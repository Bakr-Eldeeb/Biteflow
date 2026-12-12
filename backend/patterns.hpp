#pragma once
#include <algorithm>
#include <ctime>
#include <cstdint>
#include <deque>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <stdexcept>
#include <string>
#include <vector>

namespace bf {
using Money = long long;
struct Log { long long time; std::string event; std::uint64_t id; std::uint64_t request; };
inline thread_local std::uint64_t traceRequest = 0;
class ActivityLogger {
    std::mutex mutex_;
    std::deque<Log> entries_;
    std::uint64_t nextId_ = 0;
    ActivityLogger() = default;
public:
    ActivityLogger(const ActivityLogger&) = delete;
    ActivityLogger& operator=(const ActivityLogger&) = delete;
    static ActivityLogger& getInstance() { static ActivityLogger logger; return logger; }
    void write(std::string event) {
        std::lock_guard<std::mutex> lock(mutex_);
        if (entries_.size() >= 1000) entries_.pop_front();
        entries_.push_back({std::time(nullptr), std::move(event), ++nextId_, traceRequest});
    }
    std::vector<Log> read() {
        std::lock_guard<std::mutex> lock(mutex_);
        return {entries_.begin(), entries_.end()};
    }
};
inline void trace(std::string event) { ActivityLogger::getInstance().write(std::move(event)); }

struct MenuData { int id; std::string name; Money price; bool available; };
class FoodItem {
public:
    virtual ~FoodItem() = default;
    virtual Money cost() const = 0;
    virtual std::string description() const = 0;
    virtual std::string station() const = 0;
};
class BaseFood : public FoodItem {
    MenuData data_;
public:
    explicit BaseFood(MenuData data) : data_(std::move(data)) {}
    Money cost() const override { return data_.price; }
    std::string description() const override { return data_.name; }
};
class Burger : public BaseFood { public: using BaseFood::BaseFood; std::string station() const override { return "Grill"; } };
class Pizza : public BaseFood { public: using BaseFood::BaseFood; std::string station() const override { return "Oven"; } };
class Sandwich : public BaseFood { public: using BaseFood::BaseFood; std::string station() const override { return "Sandwich"; } };
class Side : public BaseFood { public: using BaseFood::BaseFood; std::string station() const override { return "Counter"; } };

class FoodCreator {
protected:
    virtual std::unique_ptr<FoodItem> createFood(const MenuData&) const = 0;
public:
    virtual ~FoodCreator() = default;
    std::unique_ptr<FoodItem> prepare(const MenuData& data) const {
        if (data.id < 1 || data.name.empty() || data.price < 0 || !data.available)
            throw std::invalid_argument("Meal unavailable");
        return createFood(data);
    }
};
#define FOOD_CREATOR(Product) \
class Product##Creator final : public FoodCreator { \
    std::unique_ptr<FoodItem> createFood(const MenuData& data) const override { \
        trace("[FACTORY] " #Product "Creator::createFood"); \
        return std::make_unique<Product>(data); \
    } \
};
FOOD_CREATOR(Burger)
FOOD_CREATOR(Pizza)
FOOD_CREATOR(Sandwich)
FOOD_CREATOR(Side)
#undef FOOD_CREATOR

class FoodDecorator : public FoodItem {
    std::unique_ptr<FoodItem> wrapped_;
    std::string name_;
    Money price_;
protected:
    virtual const char* type() const = 0;
public:
    FoodDecorator(std::unique_ptr<FoodItem> item, std::string name, Money price)
        : wrapped_(std::move(item)), name_(std::move(name)), price_(price) {
        if (!wrapped_ || price_ < 0) throw std::invalid_argument("Invalid addon");
    }
    Money cost() const override {
        trace(std::string("[DECORATOR] ") + type() + "::cost");
        return wrapped_->cost() + price_;
    }
    std::string description() const override { return wrapped_->description() + " + " + name_; }
    std::string station() const override { return wrapped_->station(); }
};
#define ADDON(Type) \
class Type final : public FoodDecorator { \
    const char* type() const override { return #Type; } \
public: using FoodDecorator::FoodDecorator; \
};
ADDON(ExtraCheese)
ADDON(ExtraBeef)
ADDON(SmokedBeef)
ADDON(SpecialSauce)
ADDON(MenuAddon)
#undef ADDON
inline std::unique_ptr<FoodItem> decorate(std::unique_ptr<FoodItem> food, const std::string& kind,
                                           const std::string& name, Money price) {
    if (kind == "cheese") return std::make_unique<ExtraCheese>(std::move(food), name, price);
    if (kind == "beef") return std::make_unique<ExtraBeef>(std::move(food), name, price);
    if (kind == "smoked") return std::make_unique<SmokedBeef>(std::move(food), name, price);
    if (kind == "sauce") return std::make_unique<SpecialSauce>(std::move(food), name, price);
    return std::make_unique<MenuAddon>(std::move(food), name, price);
}

enum class PaymentResult { Pending, PaidSimulated, Failed };
class PaymentStrategy {
public:
    virtual ~PaymentStrategy() = default;
    virtual PaymentResult pay(bool fail) const = 0;
};
class CashPayment final : public PaymentStrategy {
public:
    PaymentResult pay(bool) const override { trace("[STRATEGY] CashPayment::pay"); return PaymentResult::Pending; }
};
class CardPayment final : public PaymentStrategy {
public:
    PaymentResult pay(bool fail) const override {
        trace("[STRATEGY] CardPayment::pay");
        return fail ? PaymentResult::Failed : PaymentResult::PaidSimulated;
    }
};
class WalletPayment final : public PaymentStrategy {
public:
    PaymentResult pay(bool fail) const override {
        trace("[STRATEGY] WalletPayment::pay");
        return fail ? PaymentResult::Failed : PaymentResult::PaidSimulated;
    }
};
class DiscountStrategy {
public:
    virtual ~DiscountStrategy() = default;
    virtual Money calculateDiscount(Money) const = 0;
};
class NoDiscount final : public DiscountStrategy {
public:
    Money calculateDiscount(Money) const override { trace("[STRATEGY] NoDiscount::calculateDiscount"); return 0; }
};
class PercentageDiscount final : public DiscountStrategy {
    int percent_;
public:
    explicit PercentageDiscount(int percent) : percent_(std::clamp(percent, 0, 100)) {}
    Money calculateDiscount(Money subtotal) const override {
        trace("[STRATEGY] PercentageDiscount::calculateDiscount");
        return subtotal * percent_ / 100;
    }
};
class FixedDiscount final : public DiscountStrategy {
    Money amount_;
public:
    explicit FixedDiscount(Money amount) : amount_(std::max<Money>(0, amount)) {}
    Money calculateDiscount(Money subtotal) const override {
        trace("[STRATEGY] FixedDiscount::calculateDiscount");
        return std::min(amount_, subtotal);
    }
};
class Checkout {
    std::unique_ptr<PaymentStrategy> payment_;
    std::unique_ptr<DiscountStrategy> discount_;
public:
    void payment(std::unique_ptr<PaymentStrategy> strategy) { payment_ = std::move(strategy); }
    void discount(std::unique_ptr<DiscountStrategy> strategy) { discount_ = std::move(strategy); }
    Money savings(Money subtotal) const { return discount_->calculateDiscount(subtotal); }
    PaymentResult pay(bool fail) const { return payment_->pay(fail); }
};

enum class Status { Pending, Confirmed, Preparing, Ready, OutForDelivery, Delivered, Cancelled };
inline const std::vector<std::string> statusLabels = {
    "Pending", "Confirmed", "Preparing", "Ready", "Out for Delivery", "Delivered", "Cancelled"
};
inline const std::string& label(Status state) { return statusLabels.at(static_cast<int>(state)); }
struct OrderEvent { int id; int customer; Status status; };
class Observer {
public:
    virtual ~Observer() = default;
    virtual void update(const OrderEvent&) = 0;
};
class Subject {
public:
    virtual ~Subject() = default;
    virtual void registerObserver(const std::shared_ptr<Observer>&) = 0;
    virtual void removeObserver(const std::shared_ptr<Observer>&) = 0;
    virtual void notifyObservers() = 0;
};
class Order final : public Subject {
    OrderEvent event_;
    std::vector<std::weak_ptr<Observer>> observers_;
public:
    explicit Order(OrderEvent event) : event_(event) {}
    void registerObserver(const std::shared_ptr<Observer>& observer) override {
        for (const auto& existing : observers_) if (existing.lock() == observer) return;
        observers_.push_back(observer);
    }
    void removeObserver(const std::shared_ptr<Observer>& observer) override {
        observers_.erase(std::remove_if(observers_.begin(), observers_.end(), [&](const auto& candidate) {
            return candidate.expired() || candidate.lock() == observer;
        }), observers_.end());
    }
    void notifyObservers() override {
        trace("[OBSERVER] Order::notifyObservers");
        const auto snapshot = observers_;
        for (const auto& candidate : snapshot) if (auto observer = candidate.lock()) observer->update(event_);
    }
};
using Reaction = std::function<void(const OrderEvent&)>;
class CustomerObserver final : public Observer {
    Reaction notify_;
public:
    explicit CustomerObserver(Reaction callback) : notify_(std::move(callback)) {}
    void update(const OrderEvent& event) override { notify_(event); }
};
class KitchenObserver final : public Observer {
    Reaction project_;
public:
    explicit KitchenObserver(Reaction callback) : project_(std::move(callback)) {}
    void update(const OrderEvent& event) override { project_(event); }
};
class DeliveryObserver final : public Observer {
    Reaction project_;
public:
    explicit DeliveryObserver(Reaction callback) : project_(std::move(callback)) {}
    void update(const OrderEvent& event) override {
        if (event.status == Status::Ready || event.status == Status::OutForDelivery ||
            event.status == Status::Delivered) project_(event);
    }
};
class AdminObserver final : public Observer {
    Reaction audit_;
public:
    explicit AdminObserver(Reaction callback) : audit_(std::move(callback)) {}
    void update(const OrderEvent& event) override { audit_(event); }
};

struct CartLine { int id; int food; int quantity; std::map<int,int> addons; };
class ShoppingCart {
public:
    std::map<int,CartLine> lines;
    int nextId = 1;
    int add(CartLine line) {
        line.id = nextId++;
        lines.emplace(line.id, line);
        return line.id;
    }
    CartLine remove(int id) {
        auto previous = lines.at(id);
        lines.erase(id);
        return previous;
    }
    void restore(const CartLine& line) { lines.emplace(line.id, line); }
    int changeQuantity(int id, int quantity) {
        if (quantity < 1 || quantity > 30) throw std::invalid_argument("Invalid quantity");
        auto& line = lines.at(id);
        const int previous = line.quantity;
        line.quantity = quantity;
        return previous;
    }
};
class Command {
public:
    virtual ~Command() = default;
    virtual void execute(ShoppingCart&) = 0;
    virtual void undo(ShoppingCart&) = 0;
};
class AddItemCommand final : public Command {
    CartLine line_;
public:
    explicit AddItemCommand(CartLine line) : line_(std::move(line)) {}
    void execute(ShoppingCart& cart) override {
        line_.id = cart.add(line_);
        trace("[COMMAND] AddItemCommand::execute");
    }
    void undo(ShoppingCart& cart) override { cart.remove(line_.id); trace("[COMMAND] AddItemCommand::undo"); }
};
class RemoveItemCommand final : public Command {
    int id_;
    CartLine previous_{};
public:
    explicit RemoveItemCommand(int id) : id_(id) {}
    void execute(ShoppingCart& cart) override {
        previous_ = cart.remove(id_);
        trace("[COMMAND] RemoveItemCommand::execute");
    }
    void undo(ShoppingCart& cart) override {
        cart.restore(previous_);
        trace("[COMMAND] RemoveItemCommand::undo");
    }
};
class UpdateQuantityCommand final : public Command {
    int id_, quantity_, previous_{};
public:
    UpdateQuantityCommand(int id, int quantity) : id_(id), quantity_(quantity) {}
    void execute(ShoppingCart& cart) override {
        previous_ = cart.changeQuantity(id_, quantity_);
        trace("[COMMAND] UpdateQuantityCommand::execute");
    }
    void undo(ShoppingCart& cart) override {
        cart.changeQuantity(id_, previous_);
        trace("[COMMAND] UpdateQuantityCommand::undo");
    }
};
class CartCommandInvoker {
    std::vector<std::unique_ptr<Command>> history_;
public:
    void execute(std::unique_ptr<Command> command, ShoppingCart& cart, const std::function<void()>& save) {
        history_.reserve(std::min<std::size_t>(101,history_.size()+1));
        ShoppingCart previous = cart;
        try { command->execute(cart); save(); } catch (...) { cart = std::move(previous); throw; }
        if(history_.size()==100) history_.erase(history_.begin());
        history_.push_back(std::move(command));
    }
    bool undo(ShoppingCart& cart, const std::function<void()>& save) {
        if (history_.empty()) return false;
        ShoppingCart previous = cart;
        try { history_.back()->undo(cart); save(); } catch (...) { cart = std::move(previous); throw; }
        history_.pop_back();
        return true;
    }
    bool canUndo() const { return !history_.empty(); }
    void clear() { history_.clear(); }
};
}

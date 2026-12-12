#include "patterns.hpp"
#include <iostream>
#include <thread>
#include <type_traits>
using namespace bf;
void check(bool condition,const char* caseName) {
    if(!condition) throw std::runtime_error(caseName);
}
int main() {
    BurgerCreator creator;
    auto burger=creator.prepare({1,"Classic",14900,true});
    check(dynamic_cast<Burger*>(burger.get()) && burger->station()=="Grill","Factory Burger");
    check(dynamic_cast<Pizza*>(PizzaCreator().prepare({2,"Pizza",100,true}).get()),"Factory Pizza");
    bool rejected=false;
    try { creator.prepare({0,"",0,false}); } catch(const std::invalid_argument&) { rejected=true; }
    check(rejected,"Factory rejects invalid data");
    check(burger->cost()==14900,"Decorator base price");
    burger=decorate(std::move(burger),"cheese","Cheese",1800);
    check(burger->cost()==16700,"Single addon");
    burger=decorate(std::move(burger),"beef","Beef",4500);
    burger=decorate(std::move(burger),"cheese","Cheese",1800);
    check(burger->cost()==23000 && burger->description()=="Classic + Cheese + Beef + Cheese","Nested addon chain");
    Checkout checkout;
    checkout.discount(std::make_unique<NoDiscount>());
    check(checkout.savings(14000)==0,"No discount");
    checkout.discount(std::make_unique<PercentageDiscount>(10));
    check(checkout.savings(14555)==1455,"Percentage");
    checkout.discount(std::make_unique<FixedDiscount>(20000));
    check(checkout.savings(14555)==14555,"Fixed cap");
    checkout.payment(std::make_unique<CashPayment>());
    check(checkout.pay(false)==PaymentResult::Pending,"Cash pending");
    checkout.payment(std::make_unique<CardPayment>());
    check(checkout.pay(false)==PaymentResult::PaidSimulated && checkout.pay(true)==PaymentResult::Failed,"Card");
    checkout.payment(std::make_unique<WalletPayment>());
    check(checkout.pay(false)==PaymentResult::PaidSimulated && checkout.pay(true)==PaymentResult::Failed,"Wallet");
    int customers=0,kitchen=0,delivery=0,admin=0;
    auto c=std::make_shared<CustomerObserver>([&](const OrderEvent& e){ if(e.customer==4) ++customers; });
    auto k=std::make_shared<KitchenObserver>([&](const OrderEvent&){ ++kitchen; });
    auto d=std::make_shared<DeliveryObserver>([&](const OrderEvent&){ ++delivery; });
    auto a=std::make_shared<AdminObserver>([&](const OrderEvent&){ ++admin; });
    Order pending({1,4,Status::Pending});
    pending.registerObserver(c); pending.registerObserver(c); pending.registerObserver(k);
    pending.registerObserver(d); pending.registerObserver(a); pending.notifyObservers();
    pending.removeObserver(c); pending.notifyObservers();
    Order ready({1,4,Status::Ready});
    ready.registerObserver(d); ready.notifyObservers();
    check(customers==1 && kitchen==2 && delivery==1 && admin==2,"Observer registration, fan-out, filtering and removal");
    CartCommandInvoker invoker,other;
    ShoppingCart cart,second;
    auto save=[] {};
    invoker.execute(std::make_unique<AddItemCommand>(CartLine{0,1,2,{{1,2}}}),cart,save);
    invoker.execute(std::make_unique<UpdateQuantityCommand>(1,3),cart,save);
    invoker.execute(std::make_unique<RemoveItemCommand>(1),cart,save);
    check(cart.lines.empty() && !other.undo(second,save),"Remove and isolation");
    check(invoker.undo(cart,save) && cart.lines.at(1).quantity==3 && cart.lines.at(1).addons.at(1)==2,"Restore customization");
    check(invoker.undo(cart,save) && cart.lines.at(1).quantity==2,"Undo quantity");
    rejected=false;
    try { invoker.undo(cart,[]{throw std::runtime_error("Save failed");}); } catch(...) { rejected=true; }
    check(rejected && cart.lines.size()==1 && invoker.canUndo(),"Undo rollback");
    check(invoker.undo(cart,save) && cart.lines.empty(),"Undo add");
    static_assert(!std::is_copy_constructible_v<ActivityLogger> && !std::is_copy_assignable_v<ActivityLogger>);
    auto& logger=ActivityLogger::getInstance();
    check(&logger==&ActivityLogger::getInstance(),"Singleton identity");
    auto initial=logger.read().size();
    std::vector<std::thread> workers;
    for(int i=0;i<8;++i) workers.emplace_back([]{ for(int j=0;j<50;++j) trace("Concurrent test"); });
    for(auto& worker:workers) worker.join();
    check(logger.read().size()==initial+400,"Concurrent logger writes");
    std::cout << "All six pattern suites passed\n";
}

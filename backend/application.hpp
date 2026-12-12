#pragma once
#include <crow.h>
#include <regex>
#include <unordered_map>
#include "authentication.hpp"
#include "cart_controller.hpp"
#include "validation.hpp"

namespace bf {
struct PricedLine { Json view; Money unit; };

class Application {
    Database db_;
    bool demoMode_;
    std::uint64_t requestSequence_ = 0;
    std::mutex mutex_;
    std::unordered_map<int,CartController> carts_;
    const std::string dummySecret_=hashPassword("unusable",randomToken());
    std::map<std::string,std::unique_ptr<FoodCreator>> creators_;
    std::vector<std::shared_ptr<Observer>> observers_;

    std::string bearer(const crow::request& req) {
        auto value=req.get_header_value("Authorization");
        require(value.size()==71 && value.substr(0,7)=="Bearer ","Sign in required",401);
        return digest(value.substr(7));
    }
    Actor actor(const crow::request& req) {
        auto rows=db_.run("SELECT u.id,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>unixepoch() AND u.active=1",{bearer(req)});
        require(!rows.empty(),"Sign in required",401);
        return {rows[0]["id"],rows[0]["role"]};
    }
    Json issueSession(int id) {
        ActivityLogger::getInstance().write("[SINGLETON] ActivityLogger::getInstance");
        db_.run("DELETE FROM sessions WHERE expires<=unixepoch()");
        auto token=randomToken();
        db_.run("INSERT INTO sessions VALUES(?,?,unixepoch()+86400)",{digest(token),id});
        auto profile=first(db_.run("SELECT id,email,name,role FROM users WHERE id=?",{id}));
        return {{"token",token},{"user",profile}};
    }
    Json supported(int food) {
        return db_.run("SELECT a.id,a.name,a.arabic,a.kind,a.price,m.maximum FROM addons a JOIN menu_item_addons m ON a.id=m.addon WHERE m.food=? AND a.active=1 ORDER BY a.id",{food});
    }
    PricedLine price(const CartLine& line) {
        auto meal=first(db_.run("SELECT m.*,c.kind FROM menu_items m JOIN categories c ON c.id=m.category_id WHERE m.id=?",{line.food}),"Meal not found");
        auto item=creators_.at(meal["kind"].get<std::string>())->prepare({line.food,meal["name"],meal["price"],meal["active"]==1});
        Json selected=Json::array();
        auto options=supported(line.food);
        for(const auto& [id,quantity]:line.addons) {
            auto addon=std::find_if(options.begin(),options.end(),[id](const auto& option){return option["id"]==id;});
            require(addon!=options.end() && quantity>=1 && quantity<=(*addon)["maximum"],"Incompatible addon or quantity");
            auto snapshot=*addon;
            snapshot["quantity"]=quantity;
            selected.push_back(snapshot);
            for(int i=0;i<quantity;++i)
                item=decorate(std::move(item),snapshot["kind"],snapshot["name"],snapshot["price"]);
        }
        Money unit=item->cost();
        return {{{"id",line.id},{"food",line.food},{"name",meal["name"]},{"arabic",meal["arabic"]},
                 {"description",item->description()},{"station",item->station()},{"unit",unit},{"quantity",line.quantity},
                 {"addons",selected},{"total",unit*line.quantity}},unit};
    }
    CartLine parseLine(const Json& data) {
        CartLine line{0,number(data,"food",1,1000000000),number(data,"quantity",1,30),{}};
        Json extras=data.value("addons",Json::array());
        require(extras.is_array() && extras.size()<=20,"Invalid addons");
        for(const auto& addon:extras) {
            auto id=number(addon,"id",1,1000000000);
            require(line.addons.emplace(id,number(addon,"quantity",1,8)).second,"Duplicate addon");
        }
        return line;
    }
    CartController& cart(int id) {
        auto& controller=carts_[id];
        if(controller.loaded) return controller;
        db_.run("INSERT OR IGNORE INTO carts(user_id) VALUES(?)",{id});
        ShoppingCart loaded;
        loaded.nextId=first(db_.run("SELECT next_id FROM carts WHERE user_id=?",{id}))["next_id"];
        for(const auto& row:db_.run("SELECT * FROM cart_items WHERE user_id=?",{id})) {
            CartLine line{row["line"],row["food"],row["quantity"],{}};
            for(const auto& addon:db_.run("SELECT addon,quantity FROM cart_item_addons WHERE user_id=? AND line=?",{id,line.id}))
                line.addons[addon["addon"].get<int>()]=addon["quantity"];
            loaded.lines.emplace(line.id,std::move(line));
        }
        controller.cart=std::move(loaded);
        controller.loaded=true;
        return controller;
    }
    void saveCart(int id,const ShoppingCart& cart) {
        db_.run("UPDATE carts SET next_id=? WHERE user_id=?",{cart.nextId,id});
        db_.run("DELETE FROM cart_items WHERE user_id=?",{id});
        for(const auto& [key,line]:cart.lines) {
            db_.run("INSERT INTO cart_items VALUES(?,?,?,?)",{id,key,line.food,line.quantity});
            for(const auto& [addon,quantity]:line.addons)
                db_.run("INSERT INTO cart_item_addons VALUES(?,?,?,?)",{id,key,addon,quantity});
        }
    }
    Json cartView(CartController& controller,bool strict=false) {
        Json lines=Json::array();
        Money subtotal=0;
        for(const auto& [id,line]:controller.cart.lines) {
            try {
                auto priced=price(line).view;
                subtotal+=priced["total"].get<Money>();
                lines.push_back(priced);
            } catch(const Error&) {
                if(strict) throw;
                lines.push_back({{"id",id},{"food",line.food},{"quantity",line.quantity},{"unavailable",true}});
            } catch(const std::invalid_argument&) {
                if(strict) throw;
                lines.push_back({{"id",id},{"food",line.food},{"quantity",line.quantity},{"unavailable",true}});
            }
        }
        return {{"lines",lines},{"subtotal",subtotal},{"canUndo",controller.invoker.canUndo()}};
    }
    template<class Mutation>
    Json mutateCart(const crow::request& req,const Actor& who,const std::string& path,
                    const Json& body,Mutation apply) {
        who.only("customer");
        auto& controller=cart(who.id);
        auto key=req.get_header_value("Idempotency-Key");
        require(key.size()<=100,"Invalid cart request key");
        auto signature=key.empty()?std::string{}:digest(std::to_string(static_cast<int>(req.method))+":"+path+":"+body.dump());
        if(!key.empty()) {
            auto previous=db_.run("SELECT signature FROM cart_mutations WHERE user_id=? AND key=? AND created>unixepoch()-86400",{who.id,key});
            if(!previous.empty()) {
                require(previous[0]["signature"]==signature,"Cart request key is already in use",409);
                return cartView(controller);
            }
        }
        const auto save=[&]{
            db_.transaction([&]{
                saveCart(who.id,controller.cart);
                if(!key.empty()) {
                    db_.run("DELETE FROM cart_mutations WHERE created<=unixepoch()-86400");
                    db_.run("INSERT INTO cart_mutations(user_id,key,signature) VALUES(?,?,?)",{who.id,key,signature});
                }
            });
        };
        apply(controller,save);
        return cartView(controller);
    }
    Json quote(CartController& controller,const Json& body,Checkout& checkout) {
        auto summary=cartView(controller,true);
        require(!summary["lines"].empty(),"Your cart is empty");
        auto subtotal=summary["subtotal"].get<Money>();
        auto code=stringField(body,"code",40,false);
        checkout.discount(std::make_unique<NoDiscount>());
        if(!code.empty()) {
            auto rows=db_.run("SELECT * FROM discounts WHERE code=? AND active=1 AND minimum<=?",{code,subtotal});
            require(!rows.empty(),"Discount is unavailable for this cart");
            auto& discount=rows[0];
            if(discount["kind"]=="percent") checkout.discount(std::make_unique<PercentageDiscount>(discount["amount"]));
            else checkout.discount(std::make_unique<FixedDiscount>(discount["amount"]));
        }
        auto fee=first(db_.run("SELECT fee FROM settings WHERE id=1"))["fee"].get<Money>();
        auto savings=checkout.savings(subtotal);
        summary["fee"]=fee;
        summary["savings"]=savings;
        summary["total"]=subtotal-savings+fee;
        summary["quoteKey"]=digest(summary["lines"].dump()+":"+summary["total"].dump()+":"+summary["savings"].dump()+":"+summary["fee"].dump());
        return summary;
    }
    void publish(int id,int customer,Status status,int by) {
        db_.run("INSERT INTO order_status_history(order_id,status,actor) VALUES(?,?,?)",{id,static_cast<int>(status),by});
        Order order({id,customer,status});
        for(const auto& observer:observers_) order.registerObserver(observer);
        order.notifyObservers();
    }
    Json orderDetail(Json row,const Actor& who) {
        const int id=row["id"];
        row["state"]=label(static_cast<Status>(row["status"].get<int>()));
        row["items"]=db_.run("SELECT * FROM order_items WHERE order_id=? ORDER BY id",{id});
        for(auto& item:row["items"]) item["addons"]=db_.run("SELECT * FROM order_item_addons WHERE line=? ORDER BY addon",{item["id"]});
        row["history"]=db_.run("SELECT status,created FROM order_status_history WHERE order_id=? ORDER BY id",{id});
        row["prepSeconds"]=db_.run("SELECT COALESCE(unixepoch(MAX(CASE WHEN status=3 THEN created END)),unixepoch())-unixepoch(MIN(CASE WHEN status=2 THEN created END)) AS seconds FROM order_status_history WHERE order_id=?",{id})[0]["seconds"];
        row.erase("request_key");
        if(who.role=="kitchen" || (who.role=="delivery" && row["driver"]!=who.id)) row.erase("address");
        return row;
    }
    Json orders(const Actor& who,int id=0) {
        auto rows=db_.run(R"SQL(SELECT o.*,p.method,p.status AS payment,d.user_id AS driver
            FROM orders o JOIN payments p ON p.order_id=o.id LEFT JOIN delivery_assignments d ON d.order_id=o.id
            WHERE (?=0 OR o.id=?) AND (?='admin' OR (?='customer' AND o.user_id=?)
            OR (?='kitchen' AND EXISTS(SELECT 1 FROM kitchen_queue k WHERE k.order_id=o.id))
            OR (?='delivery' AND (d.user_id=? OR (d.user_id IS NULL AND o.status=3
                AND EXISTS(SELECT 1 FROM delivery_queue q WHERE q.order_id=o.id)))))
            ORDER BY o.id DESC LIMIT 100)SQL",{id,id,who.role,who.role,who.id,who.role,who.role,who.id});
        for(auto& row:rows) row=orderDetail(row,who);
        return rows;
    }
    Json place(const Actor& who,const Json& body) {
        auto key=stringField(body,"key",100);
        auto address=stringField(body,"address",400);
        auto method=stringField(body,"method",20);
        require(address.size()>=8,"Enter a complete delivery address");
        int order=0;
        bool created=false;
        auto& controller=cart(who.id);
        db_.transaction([&]{
            auto signature=digest(Json::array({address,method,body.value("code",std::string{}),body.value("quoteKey",std::string{})}).dump());
            auto existing=db_.run("SELECT o.id,r.signature FROM orders o LEFT JOIN checkout_receipts r ON r.order_id=o.id WHERE o.user_id=? AND o.request_key=?",{who.id,key});
            if(!existing.empty()) {
                require(existing[0]["signature"].is_null() || existing[0]["signature"]==signature,"Checkout key belongs to a different request",409);
                order=existing[0]["id"]; return;
            }
            Checkout checkout;
            auto summary=quote(controller,body,checkout);
            if(body.contains("quoteKey")) require(summary["quoteKey"]==body["quoteKey"],"Cart changed. Review the updated total.",409);
            if(method=="cash") checkout.payment(std::make_unique<CashPayment>());
            else if(method=="card") checkout.payment(std::make_unique<CardPayment>());
            else if(method=="wallet") checkout.payment(std::make_unique<WalletPayment>());
            else throw Error{400,"Unknown payment method"};
            auto payment=checkout.pay(body.value("fail",false));
            require(payment!=PaymentResult::Failed,"Simulated payment declined",409);
            db_.run("INSERT INTO orders(user_id,request_key,status,address,subtotal,savings,fee,total) VALUES(?,?,0,?,?,?,?,?)",
                {who.id,key,address,summary["subtotal"],summary["savings"],summary["fee"],summary["total"]});
            order=db_.id();
            db_.run("INSERT INTO checkout_receipts VALUES(?,?)",{order,signature});
            for(const auto& line:summary["lines"]) {
                db_.run("INSERT INTO order_items(order_id,food,name,description,unit,quantity) VALUES(?,?,?,?,?,?)",
                    {order,line["food"],line["name"],line["description"],line["unit"],line["quantity"]});
                int id=db_.id();
                for(const auto& addon:line["addons"])
                    db_.run("INSERT INTO order_item_addons VALUES(?,?,?,?,?)",{id,addon["id"],addon["name"],addon["price"],addon["quantity"]});
            }
            db_.run("INSERT INTO payments VALUES(?,?,?)",{order,method,payment==PaymentResult::Pending?"pending":"paid_simulated"});
            db_.run("DELETE FROM cart_items WHERE user_id=?",{who.id});
            publish(order,who.id,Status::Pending,who.id);
            created=true;
        });
        if(created) {
            controller.cart.lines.clear();
            controller.invoker.clear();
            trace("[ORDER] Checkout committed");
        }
        return first(orders(who,order));
    }
    Json transition(const Actor& who,int id,const Json& body) {
        auto action=stringField(body,"action",30);
        db_.transaction([&]{
            auto order=first(orders(who,id));
            auto current=static_cast<Status>(order["status"].get<int>());
            if(action=="claim") {
                who.only("delivery");
                require(current==Status::Ready && order["driver"].is_null(),"Delivery is already assigned",409);
                db_.run("INSERT INTO delivery_assignments VALUES(?,?)",{id,who.id});
                trace("[ORDER] Delivery assigned");
                return;
            }
            Status next;
            if(action=="cancel" && (who.role=="customer" || who.role=="kitchen") && current==Status::Pending)
                next=Status::Cancelled;
            else if(who.role=="kitchen" && action=="confirm" && current==Status::Pending) next=Status::Confirmed;
            else if(who.role=="kitchen" && action=="prepare" && current==Status::Confirmed) next=Status::Preparing;
            else if(who.role=="kitchen" && action=="ready" && current==Status::Preparing) next=Status::Ready;
            else if(who.role=="delivery" && order["driver"]==who.id && action=="pickup" && current==Status::Ready)
                next=Status::OutForDelivery;
            else if(who.role=="delivery" && order["driver"]==who.id && action=="deliver" && current==Status::OutForDelivery) {
                require(order["method"]!="cash" || body.value("collected",false),"Confirm cash collection",409);
                if(order["method"]=="cash") db_.run("UPDATE payments SET status='collected' WHERE order_id=?",{id});
                next=Status::Delivered;
            } else throw Error{409,"Action is unavailable for this order"};
            if(next==Status::Cancelled) db_.run("UPDATE payments SET status=CASE WHEN status='paid_simulated' THEN 'reversed_simulated' ELSE 'void' END WHERE order_id=?",{id});
            db_.run("UPDATE orders SET status=? WHERE id=?",{static_cast<int>(next),id});
            publish(id,order["user_id"],next,who.id);
            trace("[ORDER] Status changed");
        });
        return first(orders(who,id));
    }

    Json resource(const std::string& name,bool write,const Json& d) {
        if(name=="categories") {
            if(write) {
                int id=d.value("id",0);
                auto title=stringField(d,"name",100),ar=stringField(d,"arabic",100),kind=stringField(d,"kind",20);
                require(creators_.count(kind)>0,"Invalid food type");
                db_.run("INSERT INTO categories VALUES(NULLIF(?,0),?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,arabic=excluded.arabic,kind=excluded.kind",{id,title,ar,kind});
            }
            return db_.run("SELECT * FROM categories ORDER BY id");
        }
        if(name=="menu") {
            if(write) db_.transaction([&]{
                int id=d.value("id",0);
                db_.run(R"SQL(INSERT INTO menu_items VALUES(NULLIF(?,0),?,?,?,?,?,?)
                    ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,arabic=excluded.arabic,
                    description=excluded.description,price=excluded.price,active=excluded.active)SQL",
                    {id,number(d,"category_id",1,1000000000),stringField(d,"name",100),stringField(d,"arabic",100),
                    stringField(d,"description",1000),number(d,"price",0,10000000),d.value("active",true)});
                if(!id) id=db_.id();
                if(d.contains("options")) {
                    auto options=d.at("options");
                    require(options.is_array() && options.size()<=20,"Invalid options");
                    db_.run("DELETE FROM menu_item_addons WHERE food=?",{id});
                    for(const auto& option:options) db_.run("INSERT INTO menu_item_addons VALUES(?,?,?)",
                        {id,number(option,"id",1,1000000000),number(option,"maximum",1,8)});
                }
            });
            auto menu=db_.run("SELECT * FROM menu_items ORDER BY id");
            for(auto& item:menu) item["options"]=db_.run("SELECT addon AS id,maximum FROM menu_item_addons WHERE food=? ORDER BY addon",{item["id"]});
            return menu;
        }
        if(name=="addons") {
            if(write) db_.run(R"SQL(INSERT INTO addons VALUES(NULLIF(?,0),?,?,?,?,?)
                ON CONFLICT(id) DO UPDATE SET name=excluded.name,arabic=excluded.arabic,kind=excluded.kind,price=excluded.price,active=excluded.active)SQL",
                {d.value("id",0),stringField(d,"name",100),stringField(d,"arabic",100),stringField(d,"kind",20),
                 number(d,"price",0,10000000),d.value("active",true)});
            return db_.run("SELECT * FROM addons ORDER BY id");
        }
        if(name=="discounts") {
            if(write) {
                auto kind=stringField(d,"kind",20);
                require(kind=="percent" || kind=="fixed","Invalid discount type");
                db_.run(R"SQL(INSERT INTO discounts VALUES(?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET
                    kind=excluded.kind,amount=excluded.amount,minimum=excluded.minimum,active=excluded.active)SQL",
                    {stringField(d,"code",40),kind,number(d,"amount",0,kind=="percent"?100:10000000),
                    number(d,"minimum",0,10000000),d.value("active",true)});
            }
            return db_.run("SELECT * FROM discounts ORDER BY code");
        }
        if(name=="users") {
            if(write) {
                int id=d.value("id",0);
                auto role=stringField(d,"role",20);
                require(role=="customer" || role=="delivery" || role=="kitchen" || role=="admin","Invalid role");
                auto accountName=stringField(d,"name",100);
                auto email=stringField(d,"email",160);
                validateEmail(email);
                if(!id) {
                    auto password=stringField(d,"password",128);
                    require(password.size()>=10,"Use at least 10 password characters");
                    db_.run("INSERT INTO users(email,name,secret,role,active) VALUES(?,?,?,?,?)",
                        {email,accountName,hashPassword(password,randomToken()),role,d.value("active",true)});
                } else {
                    const bool active=d.value("active",true);
                    db_.transaction([&]{
                        auto previous=first(db_.run("SELECT role,active FROM users WHERE id=?",{id}));
                        if(previous["role"]=="admin" && previous["active"]==1 && (role!="admin" || !active))
                            require(first(db_.run("SELECT COUNT(*) AS n FROM users WHERE role='admin' AND active=1"))["n"]>1,"Keep at least one active admin");
                        db_.run("UPDATE users SET email=?,name=?,role=?,active=? WHERE id=?",{email,accountName,role,active,id});
                        if(previous["role"]!=role || !active) db_.run("DELETE FROM sessions WHERE user_id=?",{id});
                    });
                }
            }
            return db_.run("SELECT id,email,name,role,active FROM users ORDER BY id");
        }
        if(name=="settings") {
            if(write) db_.run("UPDATE settings SET fee=? WHERE id=1",{number(d,"fee",0,1000000)});
            return db_.run("SELECT fee FROM settings WHERE id=1");
        }
        throw Error{404,"Unknown resource"};
    }
    static void validateEmail(const std::string& email) {
        static const std::regex pattern(R"(^[^\s@]+@[^\s@]+\.[^\s@]+$)");
        require(std::regex_match(email,pattern),"Invalid email");
    }
    Json stats() {
        const std::string settled="o.status<>6 AND p.status IN ('paid_simulated','collected')";
        auto metrics=first(db_.run("SELECT COUNT(*) AS total,COALESCE(SUM(o.status<5),0) AS active,COALESCE(SUM(o.status=5),0) AS completed,"
            "COALESCE(SUM(CASE WHEN "+settled+" THEN o.total END),0) AS revenue,"
            "COALESCE(ROUND(AVG(CASE WHEN "+settled+" THEN o.total END)),0) AS average,"
            "(SELECT COUNT(*) FROM users WHERE role='customer') AS customers FROM orders o JOIN payments p ON p.order_id=o.id"));
        metrics["trend"]=db_.run("SELECT date(o.created) AS day,SUM(o.total) AS value FROM orders o JOIN payments p ON p.order_id=o.id WHERE "+settled+" GROUP BY day ORDER BY day DESC LIMIT 30");
        metrics["popular"]=db_.run("SELECT i.name,SUM(i.quantity) AS quantity FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status<>6 GROUP BY i.food,i.name ORDER BY quantity DESC LIMIT 8");
        metrics["payments"]=db_.run("SELECT status,COUNT(*) AS count FROM payments GROUP BY status");
        return metrics;
    }
    void seed() {
        db_.transaction([&]{
            auto count=first(db_.run("SELECT COUNT(*) AS n FROM categories"))["n"];
            if(count!=0) return;
            db_.file(BF_DB_DIR "/seed.sql");
            for(const std::string role:{"customer","kitchen","delivery","admin"})
                db_.run("INSERT INTO users(email,name,secret,role) VALUES(?,?,?,?)",
                    {role+"@biteflow.test","Demo "+role,hashPassword("BiteFlowDemo2026!",randomToken()),role});
            auto id=first(db_.run("SELECT id FROM users WHERE role='customer'"))["id"].get<int>();
            for(int day=1;day<=5;++day) {
                db_.run("INSERT INTO orders(user_id,request_key,status,address,subtotal,savings,fee,total,created) VALUES(?,?,5,'Demo address',?,0,2500,?,datetime('now',?))",
                    {id,"seed-"+std::to_string(day),14900*day,14900*day+2500,"-"+std::to_string(day)+" days"});
                int order=db_.id();
                db_.run("INSERT INTO order_items(order_id,food,name,description,unit,quantity) VALUES(?,1,'Classic Flame','Classic Flame',14900,?)",{order,day});
                db_.run("INSERT INTO payments VALUES(?,'card','paid_simulated')",{order});
                publish(order,id,Status::Delivered,id);
            }
        });
    }
public:
    explicit Application(const char* path,bool demo,bool production=false):db_(path),demoMode_(demo) {
        creators_.emplace("burger",std::make_unique<BurgerCreator>());
        creators_.emplace("pizza",std::make_unique<PizzaCreator>());
        creators_.emplace("sandwich",std::make_unique<SandwichCreator>());
        creators_.emplace("side",std::make_unique<SideCreator>());
        db_.file(BF_DB_DIR "/schema.sql");
        observers_.push_back(std::make_shared<CustomerObserver>([this](const OrderEvent& event){
            db_.run("INSERT INTO notifications(user_id,order_id,status) VALUES(?,?,?)",{event.customer,event.id,static_cast<int>(event.status)});
            trace("[OBSERVER] CustomerObserver::update");
        }));
        observers_.push_back(std::make_shared<KitchenObserver>([this](const OrderEvent& event){
            db_.run("INSERT INTO kitchen_queue VALUES(?,?) ON CONFLICT(order_id) DO UPDATE SET status=excluded.status",{event.id,static_cast<int>(event.status)});
            trace("[OBSERVER] KitchenObserver::update");
        }));
        observers_.push_back(std::make_shared<DeliveryObserver>([this](const OrderEvent& event){
            db_.run("INSERT INTO delivery_queue VALUES(?,?) ON CONFLICT(order_id) DO UPDATE SET status=excluded.status",{event.id,static_cast<int>(event.status)});
            trace("[OBSERVER] DeliveryObserver::update");
        }));
        observers_.push_back(std::make_shared<AdminObserver>([this](const OrderEvent& event){
            db_.run("INSERT INTO order_activity(order_id,status) VALUES(?,?)",{event.id,static_cast<int>(event.status)});
            trace("[OBSERVER] AdminObserver::update");
        }));
        if(production) {
            require(!demo,"Demo mode cannot run in production");
            for(const auto& row:db_.run("SELECT secret FROM users WHERE active=1 AND email IN ('admin@biteflow.test','customer@biteflow.test','delivery@biteflow.test','kitchen@biteflow.test')")) {
                auto secret=row["secret"].get<std::string>();
                require(hashPassword("BiteFlowDemo2026!",secret.substr(0,64))!=secret,"Active demo credentials in production database");
            }
            db_.transaction([&]{if(first(db_.run("SELECT COUNT(*) AS n FROM categories"))["n"]==0) db_.file(BF_DB_DIR "/seed.sql");});
        }
        if(demo) seed();
        auto& logger=ActivityLogger::getInstance();
        logger.write(&logger==&ActivityLogger::getInstance() ? "[SINGLETON] ActivityLogger::getInstance same instance across calls" : "[SINGLETON] Instance check failed");
    }
    void bootstrapAdmin(const std::string& email,const std::string& password) {
        validateEmail(email);
        require(password.size()>=12 && password.size()<=128,"Use 12 to 128 password characters");
        db_.transaction([&]{
            require(db_.run("SELECT id FROM users WHERE role='admin' AND active=1").empty(),"An active administrator already exists");
            db_.run("INSERT INTO users(email,name,secret,role) VALUES(?,?,?,'admin')",{email,"Administrator",hashPassword(password,randomToken())});
        });
    }
    Json dispatch(const crow::request& req,const std::string& path, int& status) {
        std::lock_guard<std::mutex> lock(mutex_);
        traceRequest=++requestSequence_;
        const bool get=req.method==crow::HTTPMethod::Get;
        const bool post=req.method==crow::HTTPMethod::Post;
        const bool patch=req.method==crow::HTTPMethod::Patch;
        const bool remove=req.method==crow::HTTPMethod::Delete;
        require(req.body.size()<=65536,"Request too large",413);
        Json body=req.body.empty()?Json::object():Json::parse(req.body);
        require(body.is_object(),"Expected a JSON object");
        if(get && path=="health") return {{"ok",true}};
        if(get && path=="config") return {{"demo",demoMode_}};
        if(get && path=="menu") {
            auto rows=db_.run("SELECT m.*,c.kind FROM menu_items m JOIN categories c ON c.id=m.category_id ORDER BY m.id");
            auto all=db_.run("SELECT m.food,a.id,a.name,a.arabic,a.kind,a.price,m.maximum FROM menu_item_addons m JOIN addons a ON a.id=m.addon WHERE a.active=1 ORDER BY m.food,a.id");
            size_t next=0;
            for(auto& row:rows) {
                row["options"]=Json::array();
                while(next<all.size() && all[next]["food"]==row["id"]) {
                    auto option=std::move(all[next++]);option.erase("food");
                    row["options"].push_back(std::move(option));
                }
            }
            return {{"categories",resource("categories",false,{})},{"items",rows}};
        }
        if(post && path=="food/preview") return price(parseLine(body)).view;
        if(post && path=="auth/demo") {
            require(demoMode_,"Endpoint not found",404);
            auto role=stringField(body,"demo",16);
            require(role=="admin" || role=="customer" || role=="kitchen" || role=="delivery","Unknown demo role");
            auto account=first(db_.run("SELECT id FROM users WHERE email=? AND role=? AND active=1",{role+"@biteflow.test",role}));
            return issueSession(account["id"]);
        }
        if(post && path=="auth/register") {
            auto email=stringField(body,"email",160),password=stringField(body,"password",128);
            auto name=stringField(body,"name",100);
            validateEmail(email);
            require(password.size()>=10,"Use at least 10 password characters");
            require(db_.run("SELECT id FROM users WHERE email=?",{email}).empty(),"Account already exists",409);
            Json session;
            db_.transaction([&]{
                db_.run("INSERT INTO users(email,name,secret,role) VALUES(?,?,?,'customer')",{email,name,hashPassword(password,randomToken())});
                session=issueSession(db_.id());
            });
            trace("[AUTH] Customer registered");
            status=201;
            return session;
        }
        if(post && path=="auth/login") {
            auto email=stringField(body,"email",160),password=stringField(body,"password",128);
            auto rows=db_.run("SELECT id,secret FROM users WHERE email=? AND active=1",{email});
            auto secret=rows.empty()?dummySecret_:rows[0]["secret"].get<std::string>();
            auto actual=hashPassword(password,secret.substr(0,64));
            require(actual.size()==secret.size() && CRYPTO_memcmp(actual.data(),secret.data(),secret.size())==0 && !rows.empty(),"Invalid credentials",401);
            trace("[AUTH] Login accepted");
            return issueSession(rows[0]["id"]);
        }
        auto who=actor(req);
        if(post && path=="auth/logout") { db_.run("DELETE FROM sessions WHERE token=?",{bearer(req)}); return {{"ok",true}}; }
        if(path=="profile" && (get || patch)) {
            if(patch) db_.run("UPDATE users SET name=? WHERE id=?",{stringField(body,"name",100),who.id});
            auto profile=first(db_.run("SELECT id,name,email,role FROM users WHERE id=?",{who.id}));
            profile["addresses"]=db_.run("SELECT id,address FROM addresses WHERE user_id=? ORDER BY id",{who.id});
            return profile;
        }
        std::smatch match;
        if(post && path=="addresses") {
            who.only("customer");
            auto address=stringField(body,"address",400);
            require(address.size()>=8,"Enter a complete delivery address");
            db_.run("INSERT OR IGNORE INTO addresses(user_id,address) VALUES(?,?)",{who.id,address});
            return {{"ok",true}};
        }
        if(remove && std::regex_match(path,match,std::regex("addresses/([0-9]{1,9})"))) {
            who.only("customer");
            db_.run("DELETE FROM addresses WHERE id=? AND user_id=?",{std::stoi(match[1]),who.id});
            return {{"ok",true}};
        }
        if(path=="cart" && get) { who.only("customer"); return cartView(cart(who.id)); }
        if(path=="cart/items" && post) {
            return mutateCart(req,who,path,body,[&](auto& controller,const auto& save){
                require(controller.cart.lines.size()<100,"Cart has reached its item limit");
                auto line=parseLine(body);
                price(line);
                controller.add(std::move(line),save);
            });
        }
        if((patch || remove) && std::regex_match(path,match,std::regex("cart/items/([0-9]{1,9})"))) {
            int line=std::stoi(match[1]);
            return mutateCart(req,who,path,body,[&](auto& controller,const auto& save){
                require(controller.cart.lines.count(line)>0,"Cart item not found",404);
                if(remove) controller.remove(line,save);
                else {
                    if(body.contains("expectedQuantity")) require(controller.cart.lines.at(line).quantity==number(body,"expectedQuantity",1,30),"Cart changed. Review the updated quantity.",409);
                    controller.update(line,number(body,"quantity",1,30),save);
                }
            });
        }
        if(post && path=="cart/undo") {
            return mutateCart(req,who,path,body,[&](auto& controller,const auto& save){
                require(controller.undo(save),"There is no cart action to undo",409);
            });
        }
        if(post && path=="checkout/preview") {
            who.only("customer");
            Checkout checkout;
            return quote(cart(who.id),body,checkout);
        }
        if(get && path=="checkout/discounts") {
            who.only("customer");
            return db_.run("SELECT code,kind,amount,minimum FROM discounts WHERE active=1 AND minimum<=? ORDER BY code",{cartView(cart(who.id))["subtotal"]});
        }
        if(path=="orders" && get) return orders(who);
        if(path=="orders" && post) { who.only("customer"); return place(who,body); }
        if(std::regex_match(path,match,std::regex("orders/([0-9]{1,9})(/status|/reorder)?"))) {
            int id=std::stoi(match[1]);
            if(get && !match[2].matched) return first(orders(who,id));
            if(post && match[2]=="/status") return transition(who,id,body);
            if(post && match[2]=="/reorder") {
                who.only("customer");
                auto order=first(orders(who,id));
                auto& controller=cart(who.id);
                auto candidate=controller.cart;
                std::vector<CartLine> valid;
                for(const auto& row:order["items"]) {
                    CartLine line{0,row["food"],row["quantity"],{}};
                    for(const auto& extra:row["addons"]) line.addons[extra["addon"].get<int>()]=extra["quantity"];
                    try { price(line); valid.push_back(line); }
                    catch(const Error&) {} catch(const std::invalid_argument&) {}
                }
                require(!valid.empty(),"No meals from this order are available");
                require(candidate.lines.size()+valid.size()<=100,"Cart has reached its item limit");
                for(const auto& line:valid) candidate.add(line);
                db_.transaction([&]{saveCart(who.id,candidate);});
                controller.cart=std::move(candidate);
                controller.invoker.clear();
                return cartView(controller);
            }
        }
        if(path=="notifications" && (get || post)) {
            who.only("customer");
            if(post) db_.run("UPDATE notifications SET seen=1 WHERE user_id=?",{who.id});
            return db_.run("SELECT id,order_id,status,seen,created FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100",{who.id});
        }
        if(path.rfind("admin/",0)==0) {
            who.only("admin");
            auto name=path.substr(6);
            if(get && name=="stats") return stats();
            if(get && name=="logs") {
                Json entries=Json::array();
                for(const auto& entry:ActivityLogger::getInstance().read())
                    entries.push_back({{"time",entry.time},{"event",entry.event},{"id",entry.id},{"request",entry.request}});
                return entries;
            }
            if(get || post) return resource(name,post,body);
        }
        throw Error{404,"Endpoint not found"};
    }
};
}

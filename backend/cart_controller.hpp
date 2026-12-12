#pragma once
#include "patterns.hpp"

namespace bf {
using namespace std;
class CartController {
public:
    ShoppingCart cart;
    CartCommandInvoker invoker;
    bool loaded=false;
    void add(CartLine line,const function<void()>& save) {
        invoker.execute(make_unique<AddItemCommand>(move(line)),cart,save);
    }
    void remove(int line,const function<void()>& save) {
        invoker.execute(make_unique<RemoveItemCommand>(line),cart,save);
    }
    void update(int line,int quantity,const function<void()>& save) {
        invoker.execute(make_unique<UpdateQuantityCommand>(line,quantity),cart,save);
    }
    bool undo(const function<void()>& save) { return invoker.undo(cart,save); }
};
}

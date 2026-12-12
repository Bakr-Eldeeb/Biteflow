#pragma once
#include "patterns.hpp"

namespace bf {
class CartController {
public:
    ShoppingCart cart;
    CartCommandInvoker invoker;
    bool loaded=false;
    void add(CartLine line,const std::function<void()>& save) {
        invoker.execute(std::make_unique<AddItemCommand>(std::move(line)),cart,save);
    }
    void remove(int line,const std::function<void()>& save) {
        invoker.execute(std::make_unique<RemoveItemCommand>(line),cart,save);
    }
    void update(int line,int quantity,const std::function<void()>& save) {
        invoker.execute(std::make_unique<UpdateQuantityCommand>(line,quantity),cart,save);
    }
    bool undo(const std::function<void()>& save) { return invoker.undo(cart,save); }
};
}

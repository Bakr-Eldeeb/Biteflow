"""Render class and data models with Graphviz; also write editable Mermaid."""
from pathlib import Path
import subprocess

root=Path(__file__).resolve().parent.parent
diagrams=root/'docs'/'diagrams'
public=root/'frontend'/'public'/'uml'
models={
 'factory':[
 ('FoodItem','BaseFood','inherit',''),('BaseFood','Burger','inherit',''),('BaseFood','Pizza','inherit',''),('BaseFood','Sandwich','inherit',''),('BaseFood','Side','inherit',''),
 ('FoodCreator','BurgerCreator','inherit',''),('FoodCreator','PizzaCreator','inherit',''),('FoodCreator','SandwichCreator','inherit',''),('FoodCreator','SideCreator','inherit',''),
 ('FoodCreator','FoodItem','depends','prepare'),('BurgerCreator','Burger','depends','creates'),('PizzaCreator','Pizza','depends','creates'),('SandwichCreator','Sandwich','depends','creates'),('SideCreator','Side','depends','creates')],
 'decorator':[
 ('FoodItem','FoodDecorator','inherit',''),('FoodItem','BaseFood','inherit',''),('FoodDecorator','FoodItem','composes','wrapped item'),
 *[('FoodDecorator',name,'inherit','') for name in ['ExtraCheese','ExtraBeef','SmokedBeef','SpecialSauce','MenuAddon']]],
 'strategy':[
 ('Checkout','PaymentStrategy','composes','payment'),('Checkout','DiscountStrategy','composes','discount'),
 *[('PaymentStrategy',name,'inherit','') for name in ['CashPayment','CardPayment','WalletPayment']],
 *[('DiscountStrategy',name,'inherit','') for name in ['NoDiscount','PercentageDiscount','FixedDiscount']]],
 'observer':[
 ('Subject','Order','inherit',''),('Order','Observer','associates','weak pointers'),
 *[('Observer',name,'inherit','') for name in ['CustomerObserver','KitchenObserver','DeliveryObserver','AdminObserver']]],
 'command':[
 ('CartController','ShoppingCart','composes','cart'),('CartController','CartCommandInvoker','composes','invoker'),('CartCommandInvoker','Command','composes','history'),
 ('CartCommandInvoker','ShoppingCart','depends','execute and undo'),('Command','ShoppingCart','depends','receiver'),
 *[('Command',name,'inherit','') for name in ['AddItemCommand','RemoveItemCommand','UpdateQuantityCommand']]],
 'singleton':[
 ('Application','ActivityLogger','depends','getInstance'),('FoodCreator','ActivityLogger','depends','trace'),
 ('CartCommandInvoker','ActivityLogger','depends','indirect via commands'),('ActivityLogger','ActivityLogger','associates','function-local instance')],
 'system':[
 ('Application','Database','composes','SQLite access'),('Application','FoodCreator','composes','factory registry'),('Application','CartController','composes','one per customer'),
 ('Application','Observer','composes','reaction objects'),('Application','Checkout','depends','one per operation'),('Application','Order','depends','order event subject'),
 ('Application','ActivityLogger','depends','trace'),('FoodCreator','FoodItem','depends','creates'),('FoodDecorator','FoodItem','composes','wrapper'),
 ('Checkout','PaymentStrategy','composes','payment'),('Checkout','DiscountStrategy','composes','discount'),
 ('CartController','CartCommandInvoker','composes','invoker'),('CartController','ShoppingCart','composes','receiver'),('CartCommandInvoker','Command','composes','history'),('Order','Observer','associates','weak pointers')]
}
models['classes-complete']=list(dict.fromkeys(edge for model in models.values() for edge in model)) + [
 ('Application','Actor','depends','authorizes'),
 ('Application','PricedLine','depends','prices'),
 ('FoodCreator','MenuData','depends','validates'),
 ('BaseFood','MenuData','composes','catalog fields'),
 ('Order','OrderEvent','composes','event'),
 ('Observer','OrderEvent','depends','update argument'),
 ('ShoppingCart','CartLine','composes','lines'),
 ('ActivityLogger','Log','composes','entries'),
]
members={
 'FoodCreator':['+ prepare(MenuData)','~ createFood(MenuData)*'],'FoodItem':['+ cost()*','+ description()*','+ station()*'],
 'FoodDecorator':['- wrapped_','+ cost()','+ description()'],'Checkout':['+ payment(strategy)','+ discount(strategy)','+ pay(fail)','+ savings(subtotal)'],
 'PaymentStrategy':['+ pay(fail)*'],'DiscountStrategy':['+ calculateDiscount(subtotal)*'],'Order':['+ registerObserver(observer)','+ removeObserver(observer)','+ notifyObservers()'],
 'Observer':['+ update(event)*'],'Command':['+ execute(cart)*','+ undo(cart)*'],'CartCommandInvoker':['+ execute(command, cart, save)','+ undo(cart, save)'],
 'ActivityLogger':['- ActivityLogger()','+ getInstance() {static}','+ write(event)','+ read()']
}
for name,edges in models.items():
    nodes=sorted({p for a,b,_,_ in edges for p in (a,b)})
    mermaid=['classDiagram']
    dot=['digraph G {','graph [bgcolor="#fff1dd" dpi=135 pad=.15 ranksep=.55 nodesep=.20];','node [shape=record style=filled fillcolor="#fffaf2" color="#9a512e" fontname="DejaVu Sans" fontsize=10];','edge [color="#754124" fontcolor="#754124" fontname="DejaVu Sans" fontsize=8];']
    for n in nodes:
        drawn=n
        if n in members:
            mermaid.append('  class '+n+' {')
            mermaid += ['    '+member.replace('{static}','$') for member in members[n]]
            mermaid.append('  }')
            drawn='{'+n+'|'+'\\l'.join(members[n]).replace('{','\\{').replace('}','\\}')+'\\l}'
        else:
            mermaid.append('  class '+n)
        dot.append(f'  "{n}" [label="{drawn}"];')
    for a,b,relation,label in edges:
        mermaid.append(f"  {a} "+{'inherit':'<|--','composes':'*--','depends':'..>','associates':'-->'}[relation]+f" {b}"+(' : '+label if label else ''))
        style={'inherit':'dir=back arrowtail=empty','composes':'dir=both arrowhead=none arrowtail=diamond','depends':'style=dashed arrowhead=open','associates':'arrowhead=open'}[relation]
        dot.append(f'  "{a}" -> "{b}" [{style} label="{label}"];')
    dot.append('}')
    (diagrams/f'{name}.mmd').write_text('\n'.join(mermaid)+'\n')
    (diagrams/f'{name}.dot').write_text('\n'.join(dot)+'\n')
    subprocess.run(['dot','-Tpng',str(diagrams/f'{name}.dot'),'-o',str(diagrams/f'{name}.png')],check=True)
    if name not in ('system','classes-complete'): (public/f'{name}.png').write_bytes((diagrams/f'{name}.png').read_bytes())

relationships={
 'users':['sessions','addresses','carts','orders','notifications','delivery_assignments','order_status_history'],
 'categories':['menu_items'],'menu_items':['menu_item_addons','cart_items','order_items'],'addons':['menu_item_addons','cart_item_addons','order_item_addons'],
 'carts':['cart_items','cart_mutations'],'cart_items':['cart_item_addons'],'orders':['checkout_receipts','order_items','payments','delivery_assignments','notifications','order_status_history','kitchen_queue','delivery_queue','order_activity'],
 'order_items':['order_item_addons']
}
erd=['erDiagram']
dot=['digraph G {','graph [rankdir=LR bgcolor="#fff1dd" pad=.2];','node [shape=box style=filled fillcolor="#fffaf2" color="#9a512e" fontname="DejaVu Sans"];']
for parent,children in relationships.items():
    for child in children:
        edge='o|' if (parent=='users' and child=='carts') or (parent=='orders' and child in ('checkout_receipts','delivery_assignments','payments','kitchen_queue','delivery_queue')) else 'o{'
        erd.append(f'  {parent.upper()} ||--{edge} {child.upper()} : owns')
        dot.append(f'  {parent} -> {child};')
for independent in ('discounts','settings'):
    erd.append(f'  {independent.upper()} {{')
    erd.append('    string key PK')
    erd.append('  }')
    dot.append(f'  {independent};')
dot.append('}')
(diagrams/'erd.mmd').write_text('\n'.join(erd)+'\n')
(diagrams/'erd.dot').write_text('\n'.join(dot)+'\n')
subprocess.run(['dot','-Tpng',str(diagrams/'erd.dot'),'-o',str(diagrams/'erd.png')],check=True)

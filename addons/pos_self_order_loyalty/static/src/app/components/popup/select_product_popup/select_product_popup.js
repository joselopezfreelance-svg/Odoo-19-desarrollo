import { Component } from "@odoo/owl";
import { ProductBox } from "@pos_self_order/app/components/product_box/product_box";

export class SelectProductPopup extends Component {
    static template = "pos_self_order_loyalty.SelectProductPopup";
    static props = {
        products: Set,
        confirm: Function,
        close: Function,
    };
    static components = { ProductBox };

    confirm(product) {
        this.props.confirm(product);
        this.props.close();
    }
}

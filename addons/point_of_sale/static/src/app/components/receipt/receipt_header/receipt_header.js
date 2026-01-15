import { Component } from "@odoo/owl";

export class ReceiptHeader extends Component {
    static template = "point_of_sale.ReceiptHeader";
    static props = {
        order: Object,
        basic_receipt: { type: Boolean, optional: true },
    };

    static defaultProps = {
        basic_receipt: false,
    };

    get order() {
        return this.props.order;
    }

    get logoUrl() {
        return this.order.config.receiptLogoUrl;
    }
}

import { ProductPage } from "@pos_self_order/app/pages/product_page/product_page";
import { patch } from "@web/core/utils/patch";

patch(ProductPage, {
    props: { ...ProductPage.props, isReward: { type: Boolean, optional: true } },
});

patch(ProductPage.prototype, {
    get addToOrderProps() {
        return {
            ...super.addToOrderProps,
            opts: this.props.isReward ? this.selfOrder.getRewardOpts() : {},
        };
    }
});

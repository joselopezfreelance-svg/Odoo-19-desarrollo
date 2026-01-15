import { ProductPage } from "@pos_self_order/app/pages/product_page/product_page";
import { patch } from "@web/core/utils/patch";

patch(ProductPage, {
    props: { ...ProductPage.props, reward_id: { type: Number, optional: true }, card_id: { type: Number, optional: true }, code: { type: String, optional: true } },
});

patch(ProductPage.prototype, {
    setup() {
        super.setup(...arguments);
        if ((this.props.reward_id && !this.reward_id) || (this.props.card_id && !this.card_id) || (this.reward_id && this.card_id && !this.isValidReward)) {
            // The reward is not valid for the selected loyalty card, go back to avoid issues.
            this.router.navigate("default");
        }
        if (this.reward_id && this.reward_id.reward_type === 'product') {
            this.state.qty = this.reward_id.reward_product_qty;
        }
    },
    get reward_id() {
        return this.selfOrder.models["loyalty.reward"].get(this.props.reward_id);
    },
    get card_id() {
        return this.selfOrder.models["loyalty.card"].get(this.props.card_id);
    },
    get isValidReward() {
        return this.card_id.program_id.id == this.reward_id.program_id.id;
    },
    get addToOrderOpts() {
        let opts = super.addToOrderOpts;
        if (this.props.reward_id && this.props.card_id) {
            opts = {
                ...opts,
                ...this.selfOrder.getRewardOpts(this.reward_id, this.card_id)
            }
        }
        return opts;
    },
    get addToOrderUiState() {
        let uiState = super.addToOrderUiState;
        if (this.props.code) {
            uiState = {
                ...uiState,
                rewardCode: this.props.code,
            }
        }
        return uiState;
    },
    canChangeQuantity() {
        const result = super.canChangeQuantity(...arguments);
        if (this.reward_id && this.reward_id.reward_type === 'product') {
            return false;
        }
        return result;
    },
});

import { CartPage } from "@pos_self_order/app/pages/cart_page/cart_page";
import { _t } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { SelectRewardPopup } from "@pos_self_order_loyalty/app/components/popup/select_reward_popup/select_reward_popup";
import { useService } from "@web/core/utils/hooks";
import { useTrackedAsync } from "@point_of_sale/app/hooks/hooks";

patch(CartPage.prototype, {
    setup() {
        super.setup();
        this.notification = useService("notification");
        this.discountAsked = false;
        this.state.couponCode = "";
        this.state.showCode = false;
        this.applyCouponCode = useTrackedAsync(this.applyCouponCode.bind(this));
    },
    async pay() {
        if (!this.discountAsked && this.selfOrder.currentOrder.getPartner()) {
            this.discountAsked = true;
            this.dialog.add(SelectRewardPopup, {
                confirm: async (reward) => {
                    await this.selfOrder.applyReward(reward);
                },
                rewardType: "discount",
            });
            return;
        }
        await super.pay();
    },
    async applyCouponCode() {
        if (!this.state.couponCode) {
            return;
        }
        if (this.selfOrder.currentOrder.uiState.appliedCode.includes(this.state.couponCode)) {
            this.state.couponCode = "";
            this.notification.add(_t("Coupon code has already been applied"), {
                type: "warning",
            });
            return;
        }
        await this.selfOrder.applyCouponCode(this.state.couponCode);
        this.selfOrder.currentOrder.uiState.appliedCode.push(this.state.couponCode);
        this.state.couponCode = "";
    },
    onKeydownCouponInput(ev) {
        if (ev.key.toUpperCase() === "ENTER") {
            this.applyCouponCode.call();
        }
    }
});

import { PosOrderline } from "@point_of_sale/app/models/pos_order_line";
import { patch } from "@web/core/utils/patch";

patch(PosOrderline.prototype, {
    initState() {
        super.initState();
        this.uiState = {
            ...this.uiState,
            rewardCode: "",
        };
    },
});
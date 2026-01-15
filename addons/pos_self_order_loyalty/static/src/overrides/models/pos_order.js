import { PosOrder } from "@point_of_sale/app/models/pos_order";
import { getOrderLineValues } from "@pos_self_order/app/services/card_utils";
import { patch } from "@web/core/utils/patch";


patch(PosOrder.prototype, {
    initState() {
        super.initState();
        this.uiState = {
            ...this.uiState,
            appliedCode: [],
        };
    },
    updateLoyaltyPoints() {
        const partner = this.getPartner();
        const cards = this.models['loyalty.card'].filter(card => card.partner_id?.id === partner?.id && card.program_id.program_type === 'loyalty')
        if (!partner || cards.length === 0) {
            return;
        }

        const programs = cards.map(card => card.program_id);
        for (const program of programs) {
            const rules = program.rule_ids;
            let pointsDifference = 0;
            for (const rule of rules) {
                if (rule.isConditionSatisfied(this)) {
                    pointsDifference += rule.getPointsToGive(this);
                }
            }
            for (const line of this.lines) {
                if (line.is_reward_line && line.reward_id.program_id === program.id) {
                    pointsDifference -= line.points_cost;
                }

            }
            program.uiState.pointsDifference = pointsDifference;
        }
    },
    removeOrderline(line, deep = true) {
        if (line.is_reward_line) {
            this.updateAppliedCouponCodes();
        }
        return super.removeOrderline(line, deep);
    },
    updateAppliedCouponCodes() {
        const actualCodes = [];
        for (const line of this.lines) {
            if (line.is_reward_line) {
                actualCodes.push(line.uiState.rewardCode);
            }
        }
        this.uiState.appliedCode = actualCodes;
    },
    computeDiscountAmount(reward, points_cost) {
        let getDiscountable;
        switch (reward.discount_applicability) {
            case "order":
                getDiscountable = this._getDiscountableOnOrder.bind(this);
                break;
            case "cheapest":
                getDiscountable = this._getDiscountableOnCheapest.bind(this);
                break;
            case "specific":
                getDiscountable = this._getDiscountableOnSpecific.bind(this);
                break;
            default:
                return;
        }
        let { discountable, discountablePerTax } = getDiscountable(reward);
        let maxDiscount = reward.discount_max_amount || Infinity;
        if (reward.discount_mode === "per_point") {
            maxDiscount = Math.min(maxDiscount, reward.discount * points_cost);
        } else if (reward.discount_mode === "per_order") {
            maxDiscount = Math.min(maxDiscount, reward.discount);
        } else if (reward.discount_mode === "percent") {
            maxDiscount = Math.min(maxDiscount, discountable * (reward.discount / 100));
        } else {
            maxDiscount = 0;
        }
        const discountFactor = discountable ? Math.min(1, maxDiscount / discountable) : 1;
        const discountPerTax = Object.entries(discountablePerTax).reduce((lst, entry) => {
            // Ignore 0 price lines
            if (!entry[1]) {
                return lst;
            }
            let taxIds = entry[0] === "" ? [] : entry[0].split(",").map((str) => parseInt(str));
            taxIds = this.models["account.tax"].filter((tax) => taxIds.includes(tax.id));

            lst.push({
                price_unit: -(Math.min(this.priceIncl, entry[1]) * discountFactor),
                tax_ids: taxIds,
            });
            return lst;
        }, []);

        return discountPerTax;
    },
});

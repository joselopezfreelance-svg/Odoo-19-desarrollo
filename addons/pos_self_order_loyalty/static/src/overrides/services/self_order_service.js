import { SelfOrder } from "@pos_self_order/app/services/self_order_service";
import { patch } from "@web/core/utils/patch";
import { rpc } from "@web/core/network/rpc";
import { _t } from "@web/core/l10n/translation";
import { SelectRewardPopup } from "@pos_self_order_loyalty/app/components/popup/select_reward_popup/select_reward_popup";
import { SelectProductPopup } from "@pos_self_order_loyalty/app/components/popup/select_product_popup/select_product_popup";
import { _newRandomRewardCode } from "@pos_loyalty/app/models/pos_order";

patch(SelfOrder.prototype, {
    async setup(env, { notification, router, printer, renderer, bus_service, dialog, pos_data }) {
        await super.setup(...arguments);
    },
    createNewOrder() {
        const order = super.createNewOrder();
        if (this.config.self_ordering_mode == "mobile") {
            const partner = this.models["res.partner"].getFirst();
            if (partner) {
                order.setPartner(partner);
            }
        }
        return order;
    },
    async _barcodePartnerAction(code) {
        if (!this.ordering) {
            return;
        }
        if (this.config.self_ordering_mode == "mobile" && this.currentOrder.getPartner()) {
            return;
        }
        // No need to check the local data, we always want to be up to date so we query the backend
        let partner = null;
        try {
            const data = await rpc(`/pos-self-order/get-partner-by-barcode/`, {
                access_token: this.access_token,
                partner_barcode: code.code,
            });
            const result = this.models.connectNewData(data);
            if (this.config.self_ordering_mode == "mobile") {
                this.data.debouncedSynchronizeLocalDataInIndexedDB();
            }
            partner = result['res.partner'].length > 0 && result['res.partner'][0];
        } catch (error) {
            this.handleErrorNotification(error);
            return;
        }
        if (!partner) {
            this.notification.add(_t("Customer not found"), {
                type: "danger",
            });
            return;
        }
        if (this.currentOrder.getPartner() !== partner) {
            this.currentOrder.setPartner(partner);
            this.currentOrder.updateLoyaltyPoints();
            this.notification.add(_t("Welcome back %s", partner.name), {
                type: "success",
            });
            this.dialog.closeAll();
        }
    },
    async _barcodeCouponCodeAction(code) {
        if (!this.ordering) {
            return;
        }
        this.dialog.closeAll();
        this.applyCouponCode(code.code);
    },

    // Loyalty programs handling
    getLoyaltyPrograms(rewardType = false, claimableOnly = false) {
        const loyalty_programs = this.models["loyalty.program"].filter((program) => program.program_type == "loyalty");
        const loyaltyPrograms = {};
        for (const program of loyalty_programs) {
            loyaltyPrograms[program.id] = program.reward_ids;
            if (rewardType) {
                loyaltyPrograms[program.id] = loyaltyPrograms[program.id].filter((reward) => reward.reward_type === rewardType)
            }
            if (claimableOnly) {
                loyaltyPrograms[program.id] = loyaltyPrograms[program.id].filter((reward) => this.getProgramPoints(program) >= reward.points)
            }
            if (loyaltyPrograms[program.id].length === 0) {
                delete loyaltyPrograms[program.id];
            }
        }
        return loyaltyPrograms;
    },
    getLoyaltyPoints(program) {
        const order = this.currentOrder;
        const partner = order.getPartner();
        if (program.is_nominative && !partner) {
            return 0;
        }
        let loyaltyCards = this.models["loyalty.card"].filter((card) => card.program_id.id == program.id);
        if (program.is_nominative) {
            loyaltyCards = loyaltyCards.filter((card) => card.partner_id && card.partner_id.id == partner.id);
        }
        return loyaltyCards.reduce((sum, card) => sum + card.points + program.uiState.pointsDifference, 0);
    },
    applyReward(reward, card, code = "") {
        if (!reward) {
            return;
        }
        if (reward.reward_type === "product") {
            this.applyRewardProduct(reward, card, code);
        } else if (reward.reward_type === "discount") {
            this.applyRewardDiscount(reward, card, code);
        }
    },
    applyRewardProduct(reward, card, code = "") {
        // Can be multiple products
        const product = reward.reward_product_ids;
        const rewardOpts = { reward_id: reward.id, card_id: card.id };
        if (code) {
            rewardOpts.code = code;
        }
        if (product.length == 1) {
            this.selectProduct(product[0].product_tmpl_id, () => {}, rewardOpts);
            return;
        }
        if (product.every((p) => p.product_tmpl_id.id === product[0].product_tmpl_id.id)) {
            this.selectProduct(product[0].product_tmpl_id, () => {}, rewardOpts);
            return;
        }
        this.dialog.add(SelectProductPopup, {
            products: new Set(product.map((p) => p.product_tmpl_id)),
            confirm: (productTemplate) => this.selectProduct(productTemplate, () => {}, rewardOpts),
        })
        return;
    },
    applyRewardDiscount(reward, card, code = "") {
        // Can be discount in %, $ or $ per point
        // Each can be on Order, cheapest product or specific product
        const rewardOpts = this.getRewardOpts(reward, card);        
        const product = reward.discount_line_product_id;
        const discountPerTax = this.currentOrder.computeDiscountAmount(reward, rewardOpts.points_cost);

        const points_cost = rewardOpts.points_cost;
        delete rewardOpts.points_cost;
        if (discountPerTax.length !== 0) {
            discountPerTax[0].points_cost = points_cost;
        }

        for (const discount of discountPerTax) {
            const newLine = this.models["pos.order.line"].create({
                order_id: this.currentOrder,
                product_id: product,
                qty: 1,
                note: "",
                price_extra: 0,
                price_type: "original",
                ...discount,
                ...rewardOpts,
            });
            if (code) {
                newLine.uiState.rewardCode = code;
            }
        }
    },
    applyRewardFromCard(card, code = "") {
        if (!card) {
            return;
        }
        if (["ewallet", "gift_card"].includes(card.program_id.program_type)){
            console.log("gift card or ewallet reward application handled here");
        } else {
            const rewards = this.getClaimableRewards(card);
            if (!rewards || rewards.length == 0) {
                return;
            }
            if (rewards.length > 1) {
                //ask user which reward he wants to apply.
                this.dialog.add(SelectRewardPopup, {
                    rewards: rewards,
                    confirm: (reward) => this.applyReward(reward, card, code),
                });
            } else {
                this.applyReward(rewards[0], card, code);
            }
        }
    },
    applyRewardFromReward(reward) {
        if (!reward) {
            return;
        }
        const program = reward.program_id;
        const partner = this.currentOrder.getPartner();
        let loyaltyCards = this.models["loyalty.card"].filter((card) => card.program_id.id == program.id && !card.isExpired());
        if (program.is_nominative) {
            if (!partner) {
                this.notification.add(_t("Please identify yourself to claim this reward."), {
                    type: "warning",
                });
                return;
            }
            loyaltyCards = loyaltyCards.filter((card) => card.partner_id && card.partner_id.id == partner.id);
        }
        if (loyaltyCards.length == 0) {
            this.notification.add(_t("No loyalty card available to claim this reward."), {
                type: "warning",
            });
            return;
        }
        // Take loyalty card with most points
        loyaltyCards = loyaltyCards.reduce((maxCard, card) => card.points > maxCard.points ? card : maxCard, loyaltyCards[0]);
        this.applyReward(reward, loyaltyCards);
    },
    updateProgramsAndRewards() {
        // Update discounts
        this.updateDiscountReward();

        // Update loyalty points
        this.currentOrder.updateLoyaltyPoints();
    },
    updateDiscountReward() {
        // Remove existing discount and re-apply them
        const rewardsToCheck = [];
        const linesToRemove = new Set();
        const linesSeen = new Set();
        for (const line of this.currentOrder.lines) {
            if (!linesSeen.has(line) && line.is_reward_line && line.reward_id.reward_type === 'discount') {
                const relatedLines = this.currentOrder.lines.filter(l => l.is_reward_line && l.reward_identifier_code === line.reward_identifier_code);
                rewardsToCheck.push([line.reward_id, line.coupon_id, line.uiState.rewardCode]);
                relatedLines.forEach(l => {
                    linesSeen.add(l);
                    linesToRemove.add(l);
                });
            }
        }
        for (const line of linesToRemove) {
            line.delete();
        }
        for (const [reward, card, code] of rewardsToCheck) {
            this.applyRewardDiscount(reward, card, code);
        }
    },
    getClaimableRewards(card) {
        if (!card) {
            return;
        }
        const potentialRewards = card.program_id.reward_ids;
        const points = card.points;
        return potentialRewards.filter((reward) => points >= reward.required_points);
    },
    async applyCouponCode(coupon_code) {
        const data = await rpc(`/pos-self-order/check-coupon-code/`, {
            access_token: this.access_token,
            coupon_code: coupon_code,
            partner_id: this.currentOrder.getPartner()?.id || null,
            order_uuid: this.currentOrder.uuid,
        });
        const result = this.models.connectNewData(data);
        if (result['loyalty.card'].length == 0) {
            this.notification.add(_t("Invalid coupon code"), {
                type: "warning",
            });
            return;
        }
        for (const card of result['loyalty.card']) {
            this.applyRewardFromCard(card, coupon_code);
        }
    },
    getRewardOpts(reward_id, card_id) {
        const rewardOpts = {
            is_reward_line: true,
            reward_id: reward_id,
            coupon_id: card_id,
            reward_identifier_code: _newRandomRewardCode(),
            points_cost: reward_id.clear_wallet ? card_id.points : reward_id.required_points,
        };
        if (reward_id.reward_type === "product") {
            rewardOpts.price_unit = 0;
            rewardOpts.qty = reward_id.reward_product_qty;
        }
        return rewardOpts;
    },
    addToOrderOpts(opts) {
        let props = super.addToOrderOpts(opts);
        if (opts.reward_id && opts.card_id) {
            props = {
                ...props,
                ...this.getRewardOpts(this.models["loyalty.reward"].get(opts.reward_id), this.models["loyalty.card"].get(opts.card_id)),
            };
        }
        return props;
    },
    addToOrderUiState(opts) {
        let uiState = super.addToOrderUiState(opts);
        if (opts.code) {
            uiState = {
                ...uiState,
                rewardCode: opts.code,
            }
        }
        return uiState;
    },
    async addToCart(
        productTemplate,
        qty,
        customer_note,
        selectedValues = {},
        customValues = {},
        comboValues = {},
        opts = {},
        uiState = {}
    ) {
        await super.addToCart(
            productTemplate,
            qty,
            customer_note,
            selectedValues,
            customValues,
            comboValues,
            opts,
            uiState
        );
        this.updateProgramsAndRewards();
    },
});

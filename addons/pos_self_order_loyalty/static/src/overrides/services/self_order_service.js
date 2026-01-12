import { SelfOrder } from "@pos_self_order/app/services/self_order_service";
import { patch } from "@web/core/utils/patch";
import { rpc } from "@web/core/network/rpc";
import { _t } from "@web/core/l10n/translation";
import { SelectRewardPopup } from "@pos_self_order_loyalty/app/components/popup/select_reward_popup/select_reward_popup";
import { SelectProductPopup } from "@pos_self_order_loyalty/app/components/popup/select_product_popup/select_product_popup";
import { _newRandomRewardCode } from "@pos_loyalty/app/models/pos_order";

patch(SelfOrder.prototype, {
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
        if (this.config.self_ordering_mode == "mobile" && this.currentOrder.getPartner()) {
            return;
        }
        let partner = this.models["res.partner"].getBy("barcode", code.code);
        if (!partner) {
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
        }
        if (!partner) {
            this.notification.add(_t("Customer not found"), {
                type: "danger",
            });
            return;
        }
        if (this.currentOrder.getPartner() !== partner) {
            this.currentOrder.setPartner(partner);
            this.notification.add(_t("Welcome back %s", partner.name), {
                type: "success",
            });
        }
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
        return loyaltyCards.reduce((sum, card) => sum + card.points, 0);
    },
    applyReward(reward, loyaltyCard) {
        if (!reward) {
            return;
        }
        const rewardLineOptions = {
            is_reward_line: true,
            reward_id: reward,
            coupon_id: loyaltyCard,
            reward_identifier_code: _newRandomRewardCode(),
            point_cost: reward.required_points,
        };
        if (reward.reward_type === "product") {
            this.applyRewardProduct(reward, rewardLineOptions);
        } else if (reward.reward_type === "discount") {
            this.applyRewardDiscount(reward, rewardLineOptions);
        }
    },
    applyRewardProduct(reward, rewardLineOptions) {
        // Can be multiple products
        const product = reward.reward_product_ids;
        if (product.length == 1) {
            this.selectProduct(product.product_tmpl_id);
            return;
        }
        if (product.every((p) => p.product_tmpl_id.id === product[0].product_tmpl_id.id)) {
            this.selectProduct(product[0].product_tmpl_id);
            return;
        }
        this.dialog.add(SelectProductPopup, {
            products: new Set(product.map((p) => p.product_tmpl_id)),
            confirm: (productTemplate) => this.selectProduct(productTemplate, () => {}, rewardLineOptions),
        })
        return;
    },
    applyRewardDiscount(reward, rewardLineOptions) {
        // Can be discount in %, $ or $ per point
        // Each can be on Order, cheapest product or specific product
        switch (reward.discount_applicability) {
            case "order":
                // this.currentOrder.addDiscountReward(reward);
                break;
            case "cheapest":
                // this.currentOrder.addDiscountReward(reward, null, true);
                break;
            case "specific":
                // if (product) {
                //     this.currentOrder.addDiscountReward(reward, product);
                // }
                break;
            default:
                return;
        }
    },
    applyRewardFromCard(card) {
        if (!card) {
            return;
        }
        const rewards = this.getClaimableRewards(card);
        if (!rewards || rewards.length == 0) {
            return;
        }
        if (rewards.length > 1) {
            //ask user which reward he wants to apply.
            this.dialog.add(SelectRewardPopup, {
                rewards: rewards,
                once: true,
                confirm: (reward) => this.applyReward(reward, card),
            });
        } else {
            this.applyReward(rewards[0], card);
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
        });
        const result = this.models.connectNewData(data);
        for (const card of result['loyalty.card']) {
            this.applyRewardFromCard(card);
        }
    },
});

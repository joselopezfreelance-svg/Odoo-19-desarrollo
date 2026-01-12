import { Component } from "@odoo/owl";
import { useSelfOrder } from "@pos_self_order/app/services/self_order_service";
import { _t } from "@web/core/l10n/translation";

export class SelectRewardPopup extends Component {
    static template = "pos_self_order_loyalty.SelectRewardPopup";
    static props = {
        rewardType: { type: String, optional: true },
        rewards: { type: Array, optional: true },
        once: { type: Boolean, optional: true },
        confirm: Function,
        close: Function,
    };
    static defaultProps = {
        rewardType: "product",
        rewards: [],
        once: false,
    };

    setup() {
        this.selfOrder = useSelfOrder();
        this.getPotentialRewards();
    }

    get order() {
        return this.selfOrder.currentOrder;
    }

    getPotentialRewards() {
        if (this.props.rewards.length > 0) {
            this.programRewards = {
                [this.props.rewards[0].program_id.id]: this.props.rewards,
            }
        } else {
            this.programRewards = this.selfOrder.getLoyaltyPrograms(this.props.rewardType);
        }   
    }

    get programs() {
        const programIds = Object.keys(this.programRewards);
        return programIds.map(id => this.selfOrder.models["loyalty.program"].get(id));
    }

    getRewards(program) {
        return this.programRewards[program.id];
    }

    getProgramPoints(program) {
        return this.selfOrder.getLoyaltyPoints(program);
    }

    getProgramPointsString(program) {
        const points = this.getProgramPoints(program);
        return points + _t(" points");
    }

    async confirm(reward) {
        await this.props.confirm(reward);
        if (!this.props.once) {
            this.getPotentialRewards();
        }
        if (!Object.keys(this.programRewards).length) {
            this.props.close();
        }
    }
}

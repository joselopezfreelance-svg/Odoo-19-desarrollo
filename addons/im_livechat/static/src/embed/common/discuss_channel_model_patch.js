import { DiscussChannel } from "@mail/discuss/core/common/discuss_channel_model";

import { fields } from "@mail/model/misc";

import { patch } from "@web/core/utils/patch";

/** @type {typeof DiscussChannel} */
const discussChannelStaticPatch = {
    /** @override */
    async getOrFetch() {
        const channel = await super.getOrFetch(...arguments);
        if (channel) {
            return channel;
        }
        // wait for restore of livechatService.savedState as channel might be inserted from there
        await this.store.isReady;
        return super.getOrFetch(...arguments);
    },
};
patch(DiscussChannel, discussChannelStaticPatch);

/** @type {import("models").DiscussChannel} */
const discussChannelPatch = {
    setup() {
        super.setup(...arguments);
        this.storeAsActiveLivechats = fields.One("Store", {
            compute() {
                return this.channel_type === "livechat" && !this.livechat_end_dt
                    ? this.store
                    : null;
            },
            inverse: "activeLivechats",
        });
    },
    get currentAgent() {
        return this.getFirstCorrespondentByFn("agent", (a, b) => b.id - a.id);
    },
    get currentBot() {
        return this.getFirstCorrespondentByFn("bot", (a, b) => b.id - a.id);
    },
    getFirstCorrespondentByFn(type, sortFn) {
        const orderedCorrespondents = this.channel_member_ids
            .filter(({ persona }) => persona?.notEq(this.store.self))
            .sort(sortFn);
        const fromCorrespondents = orderedCorrespondents.find(
            (c) => c.livechat_member_type === type
        );
        if (fromCorrespondents) {
            return fromCorrespondents.partner_id;
        }
        const orderedHistory = this.livechat_channel_member_history_ids
            .filter(
                ({ guest_id, partner_id }) =>
                    guest_id?.notEq(this.store.self) && partner_id?.notEq(this.store.self)
            )
            .sort(sortFn);
        const fromHistory = orderedHistory.find((c) => c.livechat_member_type === type);
        if (fromHistory) {
            return fromHistory.partner_id;
        }
    },
    get avatarUrl() {
        if (this.channel_type === "livechat") {
            const partner = this.currentAgent || this.currentBot;
            if (partner) {
                return partner.avatarUrl;
            }
        }
        return super.avatarUrl;
    },
    get hasAttachmentPanel() {
        return this.channel_type !== "livechat" && super.hasAttachmentPanel;
    },
    _onDeleteChatWindow() {
        if (this.isTransient && this.channel_type === "livechat") {
            this.delete();
        }
    },
};
patch(DiscussChannel.prototype, discussChannelPatch);

import { DiscussContent } from "@mail/core/public_web/discuss_content";
import { patch } from "@web/core/utils/patch";

patch(DiscussContent.prototype, {
    actionPanelAutoOpenFn() {
<<<<<<< f8949f3456b71227d730c51ea033b4df3e9ba600
        if (!this.threadActions.activeAction) {
            if (this.store.discuss.isLivechatInfoPanelOpenByDefault) {
                this.threadActions.actions.find((a) => a.id === "livechat-info")?.actionPanelOpen();
            }
            return;
||||||| 15160b2ce4efb2cf25d138eafd6c80cf8afe4a40
        if (!this.threadActions.activeAction) {
            if (this.store.discuss.isLivechatInfoPanelOpenByDefault) {
                this.threadActions.actions.find((a) => a.id === "livechat-info")?.open();
            }
            return;
=======
        const livechatInfoAction = this.threadActions.actions.find((a) => a.id === "livechat-info");
        if (livechatInfoAction && this.store.discuss.isLivechatInfoPanelOpenByDefault) {
            livechatInfoAction.open();
        } else {
            super.actionPanelAutoOpenFn();
>>>>>>> 5ec3827dc950492fde769c5474325914d44ec5a7
        }
    },
    get threadDescriptionAttClass() {
        return {
            ...super.threadDescriptionAttClass,
            "text-warning":
                this.thread.channel?.livechat_status === "need_help" && this.thread.description,
        };
    },
});

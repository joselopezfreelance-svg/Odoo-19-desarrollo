import { ThreadDescriptionDialog } from "@mail/core/public_web/thread_description_dialog";
import { patch } from "@web/core/utils/patch";

patch(ThreadDescriptionDialog.prototype, {
    get textAttClass() {
        const channel = this.props.thread?.channel;
        return {
            ...super.textAttClass,
            "text-warning": channel?.livechat_status === "need_help" && channel.description,
        };
    },
    get textareaAttClass() {
        const channel = this.props.thread?.channel;
        return {
            ...super.textareaAttClass,
            "text-warning": channel?.livechat_status === "need_help" && channel.description,
        };
    },
});

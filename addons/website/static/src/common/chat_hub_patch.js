import { ChatHub } from "@mail/core/common/chat_hub";
import { useEffect } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";

patch(ChatHub.prototype, {
    setup() {
        super.setup(...arguments);
        this.wasWebsiteEdition = false;
        useEffect(
            (isWebsiteEdition) => {
                if (isWebsiteEdition !== this.wasWebsiteEdition) {
                    this.chatHub.recomputeBubbleOffset++;
                }
                this.wasWebsiteEdition = isWebsiteEdition;
                if (!this.position.isDragging) {
                    this.resetPosition(); // to take into account new bubble offset
                }
            },
            () => [this.env.services.website?.context.edition]
        );
    },
});

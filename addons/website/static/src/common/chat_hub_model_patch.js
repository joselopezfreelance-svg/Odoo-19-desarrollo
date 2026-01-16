import { ChatHub } from "@mail/core/common/chat_hub_model";

import { patch } from "@web/core/utils/patch";

patch(ChatHub.prototype, {
    computeBubbleStart() {
        if (this.store.env.services["website"]?.context?.edition) {
            return 288; // Same as $o-we-sidebar-width
        }
        return super.computeBubbleStart();
    },
});

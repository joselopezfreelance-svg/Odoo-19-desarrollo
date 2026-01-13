import { livechatModels } from "@im_livechat/../tests/livechat_test_helpers";
import { mailDataHelpers } from "@mail/../tests/mock_server/mail_mock_server";

import { fields, makeKwArgs } from "@web/../tests/web_test_helpers";

export class DiscussChannel extends livechatModels.DiscussChannel {
    livechat_visitor_id = fields.Many2one({ relation: "website.visitor", string: "Visitor" }); // FIXME: somehow not fetched properly

    _channel_basic_info_fields() {
        return [...super._channel_basic_info_fields(), "livechat_lang_id"];
    }

    /**
     * @override
     * @type {typeof mailModels.DiscussChannel["prototype"]["_to_store"]}
     */
    _to_store(store) {
        /** @type {import("mock_models").WebsiteVisitor} */
        const WebsiteVisitor = this.env["website.visitor"];
        /** @type {import("mock_models").ResLang} */
        const ResLang = this.env["res.lang"];

        super._to_store(...arguments);
        for (const channel of this) {
            if (channel.channel_type === "livechat" && channel.livechat_visitor_id) {
                const channelInfo = {
                    livechat_visitor_id: mailDataHelpers.Store.one(
                        WebsiteVisitor.browse(channel.livechat_visitor_id)
                    ),
                    livechat_lang_id: channel.livechat_lang_id
                        ? mailDataHelpers.Store.one(
                              ResLang.browse(channel.livechat_lang_id),
                              makeKwArgs({ fields: ["name"] })
                          )
                        : false,
                };
                store._add_record_fields(this.browse(channel.id), channelInfo);
            }
        }
    }
}

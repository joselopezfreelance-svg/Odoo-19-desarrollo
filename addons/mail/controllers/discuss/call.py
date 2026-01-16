# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import http
from odoo.http import request
from odoo.addons.mail.tools.discuss import add_guest_to_context, Store


class CallController(http.Controller):

    @http.route("/discuss/upload_recording/<int:call_id>", methods=["POST"], type="http", auth="public")
    @add_guest_to_context
    def mail_call_history_upload_recording(self, ufile, call_id, **kwargs):
        call = request.env["discuss.call.history"].browse(call_id).exists()
        if not call:
            return request.make_json_response({"error": "Call history not found"}, status=404)

        # sudo: upload recording to call history
        call_sudo = call.sudo()
        attachment = request.env["ir.attachment"].sudo()._from_request_file(
            file=ufile,
            mimetype="TRUST",
            res_model="discuss.call.history",
            res_id=call_sudo.id,
            res_field="media",
        )
        call_sudo.media = attachment.id

        store = Store().add(call_sudo)
        return request.make_json_response({
            "data": {
                "store_data": store.get_result(),
                "attachment_id": attachment.id
            }
        })

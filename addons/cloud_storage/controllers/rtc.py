# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo.addons.mail.controllers.discuss.rtc import RtcController


class CloudStorageRtcController(RtcController):
    def _get_recording_destination(self, call_history):
        """
           :param: call_history: the 'discuss.call.history' record that has the attachment field
           :return: the recording destination
        """
        if call_history:
            # TODO create a cloud ir attachment, attached to the call history
            # return the cloud url of that attachment so that the SFU can upload the recording there
            return "CLOUD_URL_PLACEHOLDER"
        return super()._get_recording_destination(call_history)

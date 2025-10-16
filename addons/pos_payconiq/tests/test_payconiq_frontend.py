import json
import uuid
from contextlib import contextmanager
from unittest.mock import patch

from requests import Response

from odoo.tests.common import tagged

from odoo.addons.pos_payconiq.tests.payconiq_setup import TestPayconiq


@tagged("post_install", "-at_install")
class TestPayconiqFrontend(TestPayconiq):
    def test_payconiq_display_flow(self):
        with self.mock_payconiq_call():
            self.main_pos_config.with_user(self.pos_user).open_ui()
            self.start_pos_tour("payconiq_display_flow")

    def test_payconiq_sticker_flow(self):
        with self.mock_payconiq_call(is_sticker=True):
            self.main_pos_config.with_user(self.pos_user).open_ui()
            self.start_pos_tour("payconiq_sticker_flow")

    @contextmanager
    def mock_payconiq_call(self, is_sticker=False):
        def mock_post(url, **kwargs):
            response = Response()

            if (not is_sticker and "merchant.api.preprod.bancontact.net/v3/payments" in url) \
                or (is_sticker and "merchant.api.preprod.bancontact.net/v3/payments/pos" in url):
                response.status_code = 200
                payment_id = "payconiq_" + str(uuid.uuid4())
                response._content = json.dumps(
                    {
                        "paymentId": payment_id,
                        "_links": {
                            "qrcode": {"href": "https://example.com/payconiq_qrcode"},
                        },
                    },
                ).encode()
            else:
                response.status_code = 404

            return response

        def mock_delete(url, **kwargs):
            response = Response()
            if "merchant.api.preprod.bancontact.net/v3/payments/" in url:
                response.status_code = 200
            else:
                response.status_code = 404

            return response

        with (patch("odoo.addons.pos_payconiq.models.pos_payment_method.requests.post", mock_post),
              patch("odoo.addons.pos_payconiq.models.pos_payment_method.requests.delete", mock_delete),
              patch("odoo.addons.pos_payconiq.controllers.payconiq_controller.PayconiqController._verify_payconiq_signature")
                as mock_verify_signature):
            mock_verify_signature.return_value = self.payment_method_sticker_1.payconiq_ppid if is_sticker else self.payment_method_display.payconiq_ppid
            yield

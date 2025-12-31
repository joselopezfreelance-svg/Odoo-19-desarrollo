from odoo import Command
from odoo.exceptions import ValidationError
from odoo.tests.common import tagged

from odoo.addons.pos_payconiq import const
from odoo.addons.pos_payconiq.tests.payconiq_setup import TestPayconiq


@tagged("post_install", "-at_install")
class TestPayconiqModels(TestPayconiq):
    def test_payconiq_journal_supported_currency(self):
        ### Company EUR ###
        # EUR --> USD
        with self.assertRaises(ValidationError):
            self.payconiq_journal.currency_id = self.usd_currency
        # EUR -> False
        self.payconiq_journal.currency_id = False
        # False -> USD
        with self.assertRaises(ValidationError):
            self.payconiq_journal.currency_id = self.usd_currency
        # False -> EUR
        self.payconiq_journal.currency_id = self.eur_currency

        ### Company USD ###
        self.company.currency_id = self.usd_currency
        # EUR --> False
        with self.assertRaises(ValidationError):
            self.payconiq_journal.currency_id = False
        # EUR --> USD
        with self.assertRaises(ValidationError):
            self.payconiq_journal.currency_id = self.usd_currency

    def test_payconiq_company_supported_currency(self):
        ### Journal EUR ###
        # EUR --> USD
        self.company.currency_id = self.usd_currency
        # USD --> EUR
        self.company.currency_id = self.eur_currency

        ### Journal False ###
        self.payconiq_journal.currency_id = False
        # EUR --> USD
        with self.assertRaises(ValidationError):
            self.company.currency_id = self.usd_currency

    def test_payconiq_one_sticker_per_pos_config(self):
        test_config = self.env["pos.config"].create(
            {
                "name": "Test POS Config",
                "module_pos_restaurant": False,
            },
        )
        payment_method_sticker_3 = self.env["pos.payment.method"].create(
            {
                "name": "Payconiq - Sticker 3",
                "payment_method_type": "external_qr",
                "payment_provider": "payconiq",
                "payconiq_usage": "sticker",
                "payconiq_sticker_size": "L",
                "company_id": self.company.id,
                "journal_id": self.payconiq_journal.id,
                "payconiq_api_key": "sticker_api_key",
                "payconiq_ppid": "sticker_profile_id",
            },
        )

        with self.assertRaises(ValidationError):
            self.payment_method_sticker_1.config_ids = [Command.link(test_config.id)]
        payment_method_sticker_3.config_ids = [Command.unlink(test_config.id)]
        payment_method_sticker_3.config_ids = [Command.clear()]

        with self.assertRaises(ValidationError):
            test_config.payment_method_ids = [
                Command.link(self.payment_method_sticker_1.id),
            ]
        test_config.payment_method_ids = [Command.link(payment_method_sticker_3.id)]

    def test_prepare_display_payment_request(self):
        actual = self.payment_method_display._prepare_display_payment_request(
            amount=10.00,
            currency="EUR",
            description="sample description",
        )
        expected = [
            f"{const.API_URLS['preprod']['merchant']}/v3/payments",
            {
                "amount": 1000,
                "currency": "EUR",
                "description": "sample description",
                "identifyCallbackUrl": f"{self.payment_method_sticker_1.get_base_url()}/webhook/payconiq?mode=test",
                "callbackUrl": f"{self.payment_method_sticker_1.get_base_url()}/webhook/payconiq?mode=test",
            },
        ]
        self.assertEqual(actual, expected)

    def test_prepare_sticker_payment_request(self):
        actual = self.payment_method_sticker_1._prepare_sticker_payment_request(
            amount=10.00,
            currency="EUR",
            description="sample description",
            paymentMethodId=1,
            posId=2,
            shopName="Shop Name",
        )
        expected = [
            f"{const.API_URLS['preprod']['merchant']}/v3/payments/pos",
            {
                "amount": 1000,
                "currency": "EUR",
                "description": "sample description",
                "identifyCallbackUrl": f"{self.payment_method_sticker_1.get_base_url()}/webhook/payconiq?mode=test",
                "callbackUrl": f"{self.payment_method_sticker_1.get_base_url()}/webhook/payconiq?mode=test",
                "posId": "pm1",
                "shopId": "pos2",
                "shopName": "Shop Name",
            },
        ]
        self.assertEqual(actual, expected)

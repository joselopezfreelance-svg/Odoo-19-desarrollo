from odoo import fields, models


class PosPayment(models.Model):
    _inherit = 'pos.payment'

    payconiq_id = fields.Char("Payconiq ID", readonly=True, copy=False, index='btree_not_null')
    payconiq_qr_code_url = fields.Char("Payconiq QR Code URL", readonly=True, copy=False)

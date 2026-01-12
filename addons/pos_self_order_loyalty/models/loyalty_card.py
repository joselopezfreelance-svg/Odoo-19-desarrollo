# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import fields, models
from uuid import uuid4


class LoyaltyCard(models.Model):
    _name = 'loyalty.card'
    _inherit = 'loyalty.card'

    uuid = fields.Char(string='Uuid', readonly=True, default=lambda self: str(uuid4()), copy=False)

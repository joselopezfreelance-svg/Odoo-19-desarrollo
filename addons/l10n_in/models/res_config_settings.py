# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, fields, models


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    group_l10n_in_reseller = fields.Boolean(implied_group='l10n_in.group_l10n_in_reseller', string="Manage Reseller(E-Commerce)")
    l10n_in_gsp = fields.Selection(selection=[
        ('bvm_it_consulting', 'BVM IT Consulting'),
        ('tera_software', 'Tera Software (Deprecated)'),
    ], string="GSP",
        inverse="_set_l10n_in_gsp",  # use an inverse method to invalidate existing tokens if the GSP is changed
        store=False,
        help="Select the GST Suvidha Provider (GSP) you want to use to file your GST returns electronically.",
    )

    def get_values(self):
        res = super().get_values()
        res['l10n_in_gsp'] = self.env['ir.config_parameter'].sudo().get_param('l10n_in.gsp_provider')
        return res

    def _set_l10n_in_gsp(self):
        for config in self:
            self.env['ir.config_parameter'].sudo().set_param('l10n_in.gsp_provider', config.l10n_in_gsp)
            return

# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo import models


class ResCompany(models.Model):
    _inherit = 'res.company'

    def _localization_use_documents(self):
        """ Uruguayan localization use documents """
        self.ensure_one()
<<<<<<< 4490242c2999f9324038b3acbe5a235e75e1854c
        return self.chart_template == 'uy' or super()._localization_use_documents()

    def _is_latam(self):
        return super()._is_latam() or self.country_code == 'UY'
||||||| 57c0a78536fa38779d981482aee6ae73c132c2bc
        return self.chart_template == 'uy' or super()._localization_use_documents()
=======
        return self.chart_template == 'uy' or self.account_fiscal_country_id.code == "UY" or super()._localization_use_documents()
>>>>>>> bd8c9d652de29f2763e703d1e91c322359992235

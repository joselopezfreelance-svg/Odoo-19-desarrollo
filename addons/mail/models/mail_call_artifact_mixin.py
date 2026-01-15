from odoo import fields, models


class MailCallArtifactMixin(models.AbstractModel):
    _name = 'mail.call.artifact.mixin'
    _description = 'Mixin to manage artifacts typically created by calls, such as audio recordings'

    media = fields.Many2one("ir.attachment", string="Recording", index=True)

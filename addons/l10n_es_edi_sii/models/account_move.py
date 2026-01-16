# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, api, fields, models


class AccountMove(models.Model):
    _inherit = 'account.move'

    l10n_es_edi_is_required = fields.Boolean(
        string="Is the Spanish EDI needed",
        compute='_compute_l10n_es_edi_is_required'
    )
    l10n_es_edi_csv = fields.Char(string="CSV return code", copy=False, tracking=True)
    # Technical field to keep the date the invoice was sent the first time as
    # the date the invoice was registered into the system.
    l10n_es_registration_date = fields.Date(
        string="Registration Date", copy=False,
    )
    l10n_es_edi_sii_state = fields.Selection(
        [
            ('to_send', 'To Send'),
            ('sent', 'Sent'),
            ('error', 'Error'),
        ],
        string="Spain SII Status",
        default='to_send',
        copy=False,
        tracking=True,
    )

    # -------------------------------------------------------------------------
    # COMPUTE METHODS
    # -------------------------------------------------------------------------

    @api.depends('move_type', 'company_id', 'invoice_line_ids.tax_ids')
    def _compute_l10n_es_edi_is_required(self):
        for move in self:
            has_tax = True
            # Check it is not an importation invoice (which will be report through the DUA invoice)
            if move.is_purchase_document():
                taxes = move.invoice_line_ids.tax_ids
                has_tax = any(t.l10n_es_type and t.l10n_es_type != 'ignore' for t in taxes)
            move.l10n_es_edi_is_required = move.is_invoice() \
                                           and move.country_code == 'ES' \
                                           and move.company_id.l10n_es_sii_tax_agency \
                                           and has_tax

    def _l10n_es_is_dua(self):
        self.ensure_one()
        return any(t.l10n_es_type == 'dua' for t in self.invoice_line_ids.tax_ids.flatten_taxes_hierarchy())

    def _l10n_es_prepare_tax_details(self, filter_to_apply=None, filter_invl_to_apply=None, grouping_key_generator=None):
        return self._prepare_invoice_aggregated_taxes(
            filter_invl_to_apply=filter_invl_to_apply,
            filter_tax_values_to_apply=filter_to_apply,
            grouping_key_generator=grouping_key_generator,
        )

    def button_draft(self):
        for move in self:
            move.l10n_es_edi_sii_state = False
        super().button_draft()

    def action_l10n_es_send_sii(self):
        self.ensure_one()
        self.env['sii.service']._send_sii_invoices(self)
        return {
            'type': 'ir.actions.client',
            'tag': 'soft_reload',
        }

    def _l10n_es_edi_post_invoice(self):
        self.ensure_one()
        return self.env['sii.service']._send_sii_invoices(self)

    def _l10n_es_sii_check_move_configuration(self):
        self.ensure_one()
        errors = []

        if not self.company_id.vat:
            errors.append(_("VAT number is missing on company %s.", self.company_id.display_name))

        total_taxes = self.env['account.tax']
        for line in self.invoice_line_ids.filtered(lambda line: line.display_type not in ('line_section', 'line_subsection', 'line_note')):
            taxes = line.tax_ids.flatten_taxes_hierarchy()
            total_taxes |= taxes

            l10n_types = taxes.mapped('l10n_es_type')

            recargo_count = l10n_types.count('recargo')
            retention_count = l10n_types.count('retencion')
            sujeto_count = l10n_types.count('sujeto')
            no_sujeto_count = l10n_types.count('no_sujeto')
            no_sujeto_loc_count = l10n_types.count('no_sujeto_loc')
            if retention_count > 1:
                errors.append(_("Line %s should only have one retention tax.", line.display_name))
            if recargo_count > 1:
                errors.append(_("Line %s should only have one recargo tax.", line.display_name))
            if sujeto_count > 1:
                errors.append(_("Line %s should only have one sujeto tax.", line.display_name))
            if no_sujeto_count > 1:
                errors.append(_("Line %s should only have one no sujeto tax.", line.display_name))
            if no_sujeto_loc_count > 1:
                errors.append(_("Line %s should only have one no sujeto (localizations) tax.", line.display_name))
            if sujeto_count + no_sujeto_loc_count + no_sujeto_count > 1:
                errors.append(_("Line %s should only have one main tax.", line.display_name))

        if (
            self.is_outbound()
            and self.commercial_partner_id._l10n_es_is_foreign()
            and total_taxes
            and not any(t.tax_scope for t in total_taxes)
        ):
            errors.append(
                _("In case of a foreign customer, you need to configure the tax scope on taxes:\n%s",
                  "\n".join(total_taxes.mapped('name')))
            )
        return errors

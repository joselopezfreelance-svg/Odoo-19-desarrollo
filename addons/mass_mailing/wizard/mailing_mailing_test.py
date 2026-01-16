# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from markupsafe import Markup

from odoo import _, api, fields, models, tools
from odoo.tools.misc import file_open


class MailingMailingTest(models.TransientModel):
    _name = 'mailing.mailing.test'
    _description = 'Sample Mail Wizard'
    # allow mailing.mailing.test records to live for 10h (instead of 1h default)
    # used for quality of life in combination with '_default_email_to'
    _transient_max_hours = 10.0

    def _default_email_to(self):
        """ Fetch the last used 'email_to' to populate the email_to value, fallback to user email.
         This enables a user to do quick successive tests without having to type it every time.
         As this is a transient model, it will not always work, but is sufficient as just a default
         value. """
        return self.env['mailing.mailing.test'].search([
            ('create_uid', '=', self.env.uid),
        ], order='create_date desc', limit=1).email_to or self.env.user.email_formatted

    def _get_model_selection(self):
        """ Return mailing enabled models to use in selection values.
        It will act like a list of allowed models for Reference field. """
        result = self.env['ir.model'].sudo().search([('is_mailing_enabled', '=', True)])
        return [(model.model, model.name) for model in result]

    def _default_preview_record_ref(self):
        """ Return a default Reference value for preview, based on selected mass mailing model. """
        mailing = self.env.context.get('default_mass_mailing_id')
        if not mailing:
            return False
        mailing = self.env['mailing.mailing'].browse(mailing)
        model = mailing.mailing_model_real
        res = self.env[model].search([], limit=1)
        return f'{model},{res.id}' if res else False

    email_to = fields.Text(string='Recipients', required=True,
                           help='Carriage-return-separated list of email addresses.', default=_default_email_to)
    mass_mailing_id = fields.Many2one('mailing.mailing', string='Mailing', required=True, ondelete='cascade')
    email_from = fields.Char(string='From', compute='_compute_mailing_preview')
    subject = fields.Char(string='Subject', compute='_compute_mailing_preview')
    body_html = fields.Html(string='Preview Body', compute='_compute_mailing_preview', sanitize='email_outgoing')
    preview_record_ref = fields.Reference(string='Preview for', selection=_get_model_selection, default=_default_preview_record_ref)

    @api.depends('mass_mailing_id', 'preview_record_ref')
    def _compute_mailing_preview(self):
        for record in self:
            mailing = record.mass_mailing_id
            composer_values = {
                'composition_mode': 'mass_mail',
                'model': mailing.mailing_model_real,
                'email_from': mailing.email_from,
                'subject': mailing.subject,
                'body': mailing.body_html,
            }
            if record.preview_record_ref:
                composer = self.env['mail.compose.message'].new(composer_values)
                mail_values = composer._prepare_mail_values(record.preview_record_ref.ids)[record.preview_record_ref.id]
                record.email_from = mail_values['email_from']
                record.subject = mail_values['subject']
                record.body_html = mail_values['body_html']
            else:
                record.email_from = mailing.email_from
                record.subject = mailing.subject
                record.body_html = mailing.body_html

    def send_mail_test(self):
        self.ensure_one()
        ctx = dict(self.env.context)
        ctx.pop('default_state', None)
        self = self.with_context(ctx)

        mails_sudo = self.env['mail.mail'].sudo()
        valid_emails = []
        invalid_candidates = []
        for candidate in self.email_to.splitlines():
            test_email = tools.email_split(candidate)
            if test_email:
                valid_emails.append(test_email[0])
            else:
                invalid_candidates.append(candidate)

        mailing = self.mass_mailing_id
        # Prepending preview text here, we don't need it in '_compute_mailing_preview'
        if self.preview_record_ref:
            preview = mailing._render_field('preview', self.preview_record_ref.ids)[self.preview_record_ref.id]
        else:
            preview = mailing.preview
        body_with_preview = mailing._prepend_preview(self.body_html or '', preview)
        subject = _('[TEST] %(mailing_subject)s', mailing_subject=self.subject)

        for valid_email in valid_emails:
            mail_values = {
                'email_from': self.email_from,
                'reply_to': mailing.reply_to,
                'email_to': valid_email,
                'subject': subject,
                'body_html': body_with_preview,
                'is_notification': True,
                'mailing_id': mailing.id,
                'attachment_ids': [
                    (4, attachment.id) for attachment in mailing.attachment_ids
                ],
                'auto_delete': False,  # they are manually deleted after notifying the document
                'mail_server_id': mailing.mail_server_id.id,
            }
            if self.preview_record_ref:
                mail_values['model'] = self.preview_record_ref._name
                mail_values['res_id'] = self.preview_record_ref.id

            mail = self.env['mail.mail'].sudo().create(mail_values)
            mails_sudo |= mail
        mails_sudo.with_context({'mailing_test_mail': True}).send()

        notification_messages = []
        if invalid_candidates:
            notification_messages.append(
                _('Mailing addresses incorrect: %s', ', '.join(invalid_candidates)))

        for mail_sudo in mails_sudo:
            if mail_sudo.state == 'sent':
                notification_messages.append(
                    _('Test mailing successfully sent to %s', mail_sudo.email_to))
            elif mail_sudo.state == 'exception':
                notification_messages.append(
                    _('Test mailing could not be sent to %s:', mail_sudo.email_to) +
                    (Markup("<br/>") + mail_sudo.failure_reason)
                )

        success_count = len(mails_sudo.filtered(lambda m: m.state == 'sent'))
        # manually delete the emails since we passed 'auto_delete: False'
        mails_sudo.unlink()

        if notification_messages:
            self.mass_mailing_id._message_log(body=Markup('<ul>%s</ul>') % Markup().join(
                [Markup('<li>%s</li>') % notification_message for notification_message in notification_messages]
            ))

        total = len(valid_emails) + len(invalid_candidates)
        failed_count = total - success_count
        if failed_count > 0:
            notif_message = _(
                'Test mailing successfully sent to %(success)s recipients, and %(failed)s failed.',
                success=success_count, failed=failed_count,
            )
        else:
            notif_message = _(
                'Test mailing successfully sent to %(success)s recipients.',
                success=success_count,
            )

        return {
            'type': 'ir.actions.client',
            'tag': 'display_notification',
            'params': {
                'type': 'info',
                'message': notif_message,
            },
        }

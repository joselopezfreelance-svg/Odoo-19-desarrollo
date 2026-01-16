# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

import werkzeug

from odoo.addons.test_mail_full.tests.common import TestMailFullCommon
from odoo.tests.common import users
from odoo.tools import mute_logger
from odoo.tests import tagged


@tagged('mass_mailing')
@tagged('at_install', '-post_install')  # LEGACY at_install
class TestMassMailing(TestMailFullCommon):

    @users('user_marketing')
    @mute_logger('odoo.addons.mail.models.mail_mail')
    def test_mailing_w_blacklist_opt_out(self):
        mailing = self.env['mailing.mailing'].browse(self.mailing_bl.ids)
        mailing.write({'subject': 'Subject {{ object.name }}'})

        mailing.write({'mailing_model_id': self.env['ir.model']._get('mailing.test.optout').id})
        recipients = self._create_mailing_test_records(model='mailing.test.optout', count=10)

        # optout records 1 and 2
        (recipients[1] | recipients[2]).write({'opt_out': True})
        recipients[1].email_from = f'"Format Me" <{recipients[1].email_normalized}>'
        # blacklist records 3 and 4
        self.env['mail.blacklist'].create({'email': recipients[3].email_normalized})
        self.env['mail.blacklist'].create({'email': recipients[4].email_normalized})
        recipients[3].email_from = f'"Format Me" <{recipients[3].email_normalized}>'
        # have a duplicate email for 9
        recipients[9].email_from = f'"Format Me" <{recipients[9].email_normalized}>'
        recipient_dup_1 = recipients[9].copy()
        recipient_dup_1.email_from = f'"Format Me" <{recipient_dup_1.email_normalized}>'
        # have another duplicate for 9, but with multi emails already done
        recipient_dup_2 = recipients[9].copy()
        recipient_dup_2.email_from += f'; "TestDupe" <{recipients[8].email_normalized}>'
        # have another duplicate for 9, but with multi emails, one is different
        recipient_dup_3 = recipients[9].copy()  # this one will passthrough (best-effort)
        recipient_dup_3.email_from += '; "TestMulti" <test.multi@test.example.com>'
        recipient_dup_4 = recipient_dup_2.copy()  # this one will be discarded (youpi)

        # have a void mail
        recipient_void_1 = self.env['mailing.test.optout'].create({'name': 'TestRecord_void_1'})
        # have a falsy mail
        recipient_falsy_1 = self.env['mailing.test.optout'].create({
            'name': 'TestRecord_falsy_1',
            'email_from': 'falsymail'
        })
        recipients_all = (
            recipients + recipient_dup_1 + recipient_dup_2 + recipient_dup_3 + recipient_dup_4
            + recipient_void_1 + recipient_falsy_1
        )

        mailing.write({'mailing_domain': [('id', 'in', recipients_all.ids)]})
        mailing.action_put_in_queue()
        with self.mock_mail_gateway(mail_unlink_sent=False):
            mailing.action_send_mail()

        for recipient in recipients_all:
            with self.subTest(recipient_from=recipient.email_from):
                recipient_info = {
                    'content': f'Hello {recipient.name}',
                    'email': recipient.email_normalized or '',
                    'email_to_mail': recipient.email_from or '',
                    'email_to_recipients': [[recipient.email_from]],
                    'mail_values': {
                        'subject': f'Subject {recipient.name}',
                    },
                }
                # ; transformed into comma
                if recipient == recipient_dup_2:
                    recipient_info['email_to_mail'] = '"Format Me" <test.record.09@test.example.com>,"TestDupe" <test.record.08@test.example.com>'
                if recipient == recipient_dup_3:
                    recipient_info['email_to_mail'] = '"Format Me" <test.record.09@test.example.com>,"TestMulti" <test.multi@test.example.com>'
                    # multi email -> outgoing email contains all emails
                    recipient_info['email_to_recipients'] = [['"Format Me" <test.record.09@test.example.com>', '"TestMulti" <test.multi@test.example.com>']]
                if recipient == recipient_dup_4:
                    recipient_info['email_to_mail'] = '"Format Me" <test.record.09@test.example.com>,"TestDupe" <test.record.08@test.example.com>'

                # opt-out: cancel (cancel mail)
                if recipient in recipients[1] | recipients[2]:
                    recipient_info['trace_status'] = "cancel"
                    recipient_info['failure_type'] = "mail_optout"
                # blacklisted: cancel (cancel mail)
                elif recipient in recipients[3] | recipients[4]:
                    recipient_info['trace_status'] = "cancel"
                    recipient_info['failure_type'] = "mail_bl"
                # duplicates: cancel (cancel mail)
                elif recipient in (recipient_dup_1, recipient_dup_2, recipient_dup_4):
                    recipient_info['trace_status'] = "cancel"
                    recipient_info['failure_type'] = "mail_dup"
                # void: cancel (cancel mail)
                elif recipient == recipient_void_1:
                    recipient_info['trace_status'] = 'cancel'
                    recipient_info['failure_type'] = "mail_email_missing"
                # falsy: cancel (cancel mail)
                elif recipient == recipient_falsy_1:
                    recipient_info['trace_status'] = "cancel"
                    recipient_info['failure_type'] = "mail_email_invalid"
                    recipient_info['email'] = recipient.email_from  # normalized is False but email should be falsymail
                else:
                    email = self._find_sent_email(self.user_marketing.email_formatted, recipient_info['email_to_recipients'][0])
                    # preview correctly integrated rendered qweb
                    self.assertIn(
                        'Hi %s :)' % recipient.name,
                        email['body'])
                    # rendered unsubscribe
                    self.assertIn(
                        '%s/mailing/%s/confirm_unsubscribe' % (mailing.get_base_url(), mailing.id),
                        email['body'])
                    unsubscribe_href = self._get_href_from_anchor_id(email['body'], "url6")
                    unsubscribe_url = werkzeug.urls.url_parse(unsubscribe_href)
                    unsubscribe_params = unsubscribe_url.decode_query().to_dict(flat=True)
                    self.assertEqual(int(unsubscribe_params['document_id']), recipient.id)
                    self.assertEqual(unsubscribe_params['email'], recipient.email_normalized)
                    self.assertEqual(
                        mailing._generate_mailing_recipient_token(unsubscribe_params['document_id'], (unsubscribe_params['email'])),
                        unsubscribe_params['hash_token']
                    )
                    # rendered view
                    self.assertIn(
                        '%s/mailing/%s/view' % (mailing.get_base_url(), mailing.id),
                        email['body'])
                    view_href = self._get_href_from_anchor_id(email['body'], "url6")
                    view_url = werkzeug.urls.url_parse(view_href)
                    view_params = view_url.decode_query().to_dict(flat=True)
                    self.assertEqual(int(view_params['document_id']), recipient.id)
                    self.assertEqual(view_params['email'], recipient.email_normalized)
                    self.assertEqual(
                        mailing._generate_mailing_recipient_token(view_params['document_id'], (view_params['email'])),
                        view_params['hash_token']
                    )

            self.assertMailTraces(
                [recipient_info], mailing, recipient,
                mail_links_info=[[
                    ('url0', 'https://www.odoo.tz/my/%s' % recipient.name, True, {}),
                    ('url1', 'https://www.odoo.be', True, {}),
                    ('url2', 'https://www.odoo.com', True, {}),
                    ('url3', 'https://www.odoo.eu', True, {}),
                    ('url4', 'https://www.example.com/foo/bar?baz=qux', True, {'baz': 'qux'}),
                    ('url5', '%s/event/dummy-event-0' % mailing.get_base_url(), True, {}),
                    # view is not shortened and parsed at sending
                    ('url6', '%s/view' % mailing.get_base_url(), False, {}),
                    ('url7', 'mailto:test@odoo.com', False, {}),
                    # unsubscribe is not shortened and parsed at sending
                    ('url8', '%s/unsubscribe_from_list' % mailing.get_base_url(), False, {}),
                ]],
                check_mail=True,
            )

        # sent: 15, 2 bl, 3 opt-out, 3 invalid -> 7 remaining
        # ignored: 2 bl + 3 optout + 2 invalid + 1 duplicate; failed: 0
        self.assertMailingStatistics(mailing, expected=16, delivered=7, sent=7, canceled=9, failed=0)

    # tests should be a little more fleshed out as the feature reaches maturity,
    # for now these are mostly to underline what I think should be tested
    #
    # review todelete notes:
    # eya, thanks for checking my PR :)
    #
    # Overall I'm not certain of my approach on this commit.
    # The goal of it is that any _mailing_enabled model gets to access a Send Email toolbar action redirecting
    # to either massmail-mode composer or mailing creation, depending on access rights.
    #
    # The custom logic allowing for that is trivial enough: on mailing.mailing, action_model_mass_mail()
    # takes in current user permissions, a model name and a list of IDs to redirect users to either the composer or
    # the mailing form, with target model and IDs prefilled-in. This model action can then be called by an ir.actions.server
    # action, which you'd typically bind to a model, for it to appear in the toolbar
    #
    # But! Since we don't want to do 11 bridge modules to inject that singular action as a proper XML action for each
    # of the 13 models I have to support, we need to inject that action somewhere as actions get added to the toolbar.
    #
    # While I could inject it in the JS method fetching available actions from the backend (somewhere in view.js),
    # I do still need to check that the _mailing_enabled attribute is set on that model, and that's information which the
    # frontend models do not have access to (as far as I'm aware).
    #
    # If I'm going to be making a backend call anyways, I might as well put my injection login in the backend, hence the
    # get_bindings() override (mass_mailing/models/ir_actions.py).
    # Of course, your bindings need to be actions so they can be properly recognized down the line
    # by the web framework's action service. So essentially, the key part of that injection is the XMLID of the action
    # you want executed.
    #
    # My first thought was to create a "polymorphic" ir.actions.server action, theoretically able to pass
    # on any model name and selected IDs set to the model action; unfortunately this seems incompatible with server actions.
    # Sending records that don't exactly match the expected model of a server action simply makes these records unavailable.
    #
    # The option I went with was a client action, which calls the backend and executes the received action.
    # While it works, it also further splits the fragmented logic of this feature: an ir_actions override,
    # a XML client action, the matching JS code and a mailing.mailing method.
    #
    # This also makes the feature less practical to test than I'd like.
    #
    # How to make it better:
    # - Move the action_model_mass_mail() logic fully to the JS client action?
    def test_send_mailing_action_presence(self):
        """
        Test that _mailing_enabled models have access to the Send Email toolbar action.
        """
        send_mail_action = self.env.ref('mass_mailing.action_toolbar_mass_mail')
        contact_views = self.env['mailing.contact'].get_views([(False, 'form'), (False, 'list')], {'toolbar': True})['views']
        portal_views = self.env['mail.test.portal'].get_views([(False, 'form'), (False, 'list')], {'toolbar': True})['views']

        contact_list_actions = contact_views['list']['toolbar'].get('action', {})
        contact_form_actions = contact_views['form']['toolbar'].get('action', {})
        portal_list_actions = portal_views['list']['toolbar'].get('action', {})

        self.assertTrue(any(a['id'] == send_mail_action.id for a in contact_list_actions),
            'Action should be present in mailing-enabled models for list and kanban views')
        self.assertFalse(any(a['id'] == send_mail_action.id for a in contact_form_actions),
            'Action should not be present for other types of views')
        self.assertFalse(any(a['id'] == send_mail_action.id for a in portal_list_actions),
            'Action should not be present for non-mailing-enabled models')

    def test_send_mailing_action_window(self):
        """ Test that the Send Mailing action functions as expected """
        recipients = self._create_mailing_test_records(model='mail.test.rating', count=5)

        action_marketing_user = self.env['mailing.mailing'].with_user(self.user_marketing) \
            .action_model_mass_mail(recipients._name, recipients._ids)
        action_employee = self.env['mailing.mailing'].with_user(self.user_employee) \
            .action_model_mass_mail(recipients._name, recipients._ids)

        self.assertEqual(action_marketing_user['type'], 'ir.actions.act_window')
        self.assertEqual(action_employee['type'], 'ir.actions.act_window')

        self.assertEqual(action_marketing_user['res_model'], 'mailing.mailing',
            'Marketing user should be directed to a mailing window')
        self.assertEqual(action_employee['res_model'], 'mail.compose.message',
            'Unprivileged employee should be directed to the classic composer')

        self.assertTrue(action_marketing_user['context']['default_mailing_domain'],
            'Marketing user should have a set default mailing domain')

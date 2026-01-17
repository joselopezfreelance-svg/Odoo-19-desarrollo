# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

import odoo.tests
from odoo.tests import Form

from odoo.addons.product_matrix.tests.common import TestMatrixCommon


@odoo.tests.tagged('post_install', '-at_install')
class TestPurchaseMatrixUi(TestMatrixCommon):

    def test_purchase_matrix_ui(self):
        self.start_tour("/odoo", 'purchase_matrix_tour', login="admin")

        # Ensures some dynamic create variants have been created by the matrix
        # Ensures a PO has been created with exactly x lines ...

        self.assertEqual(len(self.matrix_template.product_variant_ids), 7)
        self.assertEqual(len(self.matrix_template.product_variant_ids.product_template_attribute_value_ids), 6)
        self.assertEqual(len(self.matrix_template.attribute_line_ids.product_template_value_ids), 8)

        # check variant (PAV11, PAV21, PAV31) is not created because the two cell on it were 0
        dyn = self.matrix_template.product_variant_ids.filtered(
            lambda p: p.product_template_variant_value_ids.mapped('name') == ['PAV11', 'PAV21', 'PAV31']
        )
        self.assertFalse(dyn)

        self.env['purchase.order.line'].search([('product_id', 'in', self.matrix_template.product_variant_ids.ids)]).order_id.button_confirm()
        self.matrix_template.flush_recordset()
        self.assertEqual(round(self.matrix_template.purchased_product_qty, 2), 51.8)
        for variant in self.matrix_template.product_variant_ids:
            # 5 and 9.2 because of no variant attributes
            self.assertIn(round(variant.purchased_product_qty, 2), [5, 9.2])

        # Ensure no duplicate line has been created on the PO.
        # NB: the *2 is because the no_variant attribute doesn't create a variant
        # but still gives different order lines.
        self.assertEqual(
            len(self.env['purchase.order.line'].search([('product_id', 'in', self.matrix_template.product_variant_ids.ids)])),
            len(self.matrix_template.product_variant_ids)*2
        )

    def test_translate_never_variant(self):
        self.env['res.lang']._activate_lang('fr_BE')
        french_partner = self.env['res.partner'].create({
            'name': 'French Partner',
            'lang': 'fr_BE',
            'email': 'french.partner@test.com',
        })
        matrix_lang = self.matrix_template.with_context(lang='fr_BE')
        matrix_lang.name = 'matrixFR'
        att_line_lang = matrix_lang.valid_product_template_attribute_line_ids[3]
        att_line_lang.attribute_id.name = 'PA4FR'
        att_line_lang.product_template_value_ids[0].product_attribute_value_id.name = 'PAV41FR'
        self.matrix_template.product_variant_ids = self.env['product.product'].create({'name': self.matrix_template.name})
        purchase_order = Form(self.env['purchase.order'])
        purchase_order.partner_id = french_partner
        purchase_order = purchase_order.save()

        with Form(purchase_order) as po:
            with po.order_line.new() as line:
                line.product_no_variant_attribute_value_ids = self.matrix_template.valid_product_template_attribute_line_ids[3].product_template_value_ids[0]
                line.product_id = self.matrix_template.product_variant_id
            po.save()
        self.assertEqual(purchase_order.order_line.name, 'matrixFR\nPA4FR: PAV41FR')

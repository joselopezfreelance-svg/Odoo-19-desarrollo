from odoo import fields, http
from odoo.addons.pos_self_order.controllers.orders import PosSelfOrderController


class PosSelfOrderControllerLoyalty(PosSelfOrderController):
    @http.route('/pos-self-order/get-partner-by-barcode', auth='public', type='jsonrpc', website=True)
    def get_partner(self, access_token, partner_barcode):
        pos_config = self._verify_pos_config(access_token)
        partner = pos_config.env['res.partner'].search([('barcode', '=', partner_barcode)], limit=1)
        return {
            'res.partner': pos_config.env['res.partner']._load_pos_self_data_read(partner, pos_config) if len(partner) else [],
            'loyalty.card': pos_config.env['loyalty.card']._load_pos_self_data_read(
                pos_config.env['loyalty.card'].search([('partner_id', '=', partner.id)]), pos_config
            ) if len(partner) else [],
        }

    @http.route('/pos-self-order/check-coupon-code', auth='public', type='jsonrpc', website=True)
    def check_coupon_code(self, access_token, coupon_code):
        # The coupon can either be a loyalty card or a loyalty rule with code
        # We first check the loyalty rule with code, if it exists we create a loyalty card for it
        # We then check all the loyalty cards and return the corresponding ones
        pos_config = self._verify_pos_config(access_token)

        # Check loyalty rules
        program_ids = pos_config._get_program_ids()
        corresponding_rule_id = False
        corresponding_coupon_id = False
        corresponding_program_id = False
        # corresponding_rule_ids should be at most 1 due to unique constraint on code
        corresponding_rule_id = program_ids.rule_ids.filtered_domain([('mode', '=', 'with_code'), ('code', '=', coupon_code)])
        if corresponding_rule_id:
            corresponding_program_id = corresponding_rule_id.program_id
            corresponding_coupon_id = pos_config.env['loyalty.card'].create({
                'program_id': corresponding_program_id.id,
                'points': corresponding_rule_id.reward_point_amount,
            })
        else:
            # corresponding_rule_ids should be at most 1 due to unique constraint on code
            corresponding_coupon_id = program_ids.coupon_ids.filtered(lambda c: c.code == coupon_code and (not c.expiration_date or c.expiration_date >= fields.Date.context_today(self)))
            if corresponding_coupon_id:
                if corresponding_coupon_id.points < min(corresponding_coupon_id.program_id.reward_ids.mapped('required_points')):
                    corresponding_coupon_id = False  # if the coupon has not enough points for any rewards, we ignore it
                corresponding_program_id = corresponding_coupon_id.program_id

        if not corresponding_program_id:
            return {'loyalty.program': [], 'loyalty.card': [], 'loyalty.rule': [], 'loyalty.reward': []}

        # Lock the loyalty program row to block several processes that try to
        # read it at the same time. We also use NOWAIT to make sure we trigger a
        # serialization error when the processes don't have the lock and thus,
        # trigger a retry of the transaction.
        self.env.cr.execute("""
            SELECT id FROM loyalty_program WHERE id=%s FOR UPDATE NOWAIT
        """, (corresponding_program_id.id,))

        if corresponding_program_id.limit_usage and corresponding_program_id.total_order_count >= corresponding_program_id.max_usage:
            return {'loyalty.program': [], 'loyalty.card': [], 'loyalty.rule': [], 'loyalty.reward': []}

        return {
            'loyalty.program': pos_config.env['loyalty.program']._load_pos_self_data_read(corresponding_program_id, pos_config),
            'loyalty.card': pos_config.env['loyalty.card']._load_pos_self_data_read(corresponding_coupon_id, pos_config),
            # 'loyalty.rule': pos_config.env['loyalty.rule']._load_pos_self_data_read(corresponding_program_id.rule_ids, pos_config),
            'loyalty.reward': pos_config.env['loyalty.reward']._load_pos_self_data_read(
                corresponding_program_id.reward_ids.filtered_domain(self.env['loyalty.reward']._get_active_products_domain()).filtered(lambda r: r.required_points <= (corresponding_coupon_id.points if corresponding_coupon_id else 0)),
                pos_config
            ),
        }

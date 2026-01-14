# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, models


class PosOrder(models.Model):
    _name = 'pos.order'
    _inherit = 'pos.order'

    def action_pos_order_paid(self):
        res = super().action_pos_order_paid()
        if self.source not in ['mobile', 'kiosk']:
            return res

        # Here we want to update the loyalty cards (update points, link them to order, etc.)
        # All of this only if the order is paid
        if self.state in ['draft', 'cancel']:
            return res

        # Add points
        loyalty_cards = self.config_id._get_program_ids().filtered(lambda p: p.program_type == 'loyalty').coupon_ids.filtered(lambda c: c.is_valid_for_order(self))

        card_changed = []
        for card in loyalty_cards:
            rules = card.program_id.rule_ids
            point_to_add = 0
            for rule in rules:
                if rule._is_condition_satisfied(self):
                    point_to_add += rule._get_points_to_add(self)
            if point_to_add > 0:
                card.points += point_to_add
                card_changed.append((card, point_to_add))

        # Substract points used in rewards
        for line in self.lines:
            if line.is_reward_line:
                coupon = line.coupon_id
                coupon.points -= line.points_cost
                coupon.source_pos_order_id = self
                card_changed.append((coupon, -line.points_cost))

        # TODO check if I need to send a creation email here for new coupons

        # Adding loyalty history lines
        loyalty_points = [
            {
                'order_id': self.id,
                'order_model': 'pos.order',
                'card_id': card.id,
                'used': min(points, 0),
                'issued': max(points, 0),
                'description': _('Points %(action)s via Self Order at %(config_name)s', action='added' if points > 0 else 'used', config_name=self.config_id.name),
            }
            for (card, points) in card_changed
        ]
        self.env['loyalty.history'].sudo().create(loyalty_points)
        return res

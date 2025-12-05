# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, models
from odoo.fields import Domain


class ResourceCalendar(models.Model):
    _inherit = 'resource.calendar'

    # Override the method to add 'attendance_ids.work_entry_type_id.category' to
    # the dependencies
    @api.depends('attendance_ids.work_entry_type_id.category')
    def _compute_hours_per_week(self):
        super()._compute_hours_per_week()

    def _get_global_attendances(self):
        global_attendances = super()._get_global_attendances()
        return global_attendances.filtered_domain(
            Domain.OR(
                [
                    Domain('work_entry_type_id', '=', False),
                    Domain('work_entry_type_id.category', '=', 'working_time'),
                ],
            ),
        )

    def _work_intervals_batch(self, start_dt, end_dt, resources=None, domain=None, tz=None, compute_leaves=True):
        work_intervals = super()._work_intervals_batch(
            start_dt,
            end_dt,
            resources=resources,
            domain=domain,
            tz=tz,
            compute_leaves=compute_leaves,
        )

        if not compute_leaves:
            return work_intervals

        if not resources:
            resources = self.env["resource.resource"]
            resources_list = [resources]
        else:
            resources_list = list(resources) + [self.env["resource.resource"]]

        leave_attendance_intervals = self.sudo()._attendance_intervals_batch(
            start_dt,
            end_dt,
            resources=resources,
            domain=[("work_entry_type_id.category", "=", "absence")],
            tz=tz,
        )
        return {r.id: (work_intervals[r.id] - leave_attendance_intervals[r.id]) for r in resources_list}

import { registry } from "@web/core/registry";

registry.category("actions").add("toolbar_send_mass_mail", async (env, action) => {
    const act = await env.services.orm.call("mailing.mailing", "action_model_mass_mail", [
        [],
        action.context.active_model,
        action.context.active_ids,
    ]);
    return act;
});

import { FONT_AWESOME } from "@html_builder/utils/option_sequence";
import { Plugin } from "@html_editor/plugin";
import { withSequence } from "@html_editor/utils/resource";
import { registry } from "@web/core/registry";
import { MassMailingFontAwesomeOptionComponent } from "../options/font_awesome_option";

class MassMailingFontAwesomeOptionPlugin extends Plugin {
    static id = "mass_mailing.FontAwesomeOption";
    resources = {
        builder_options: [withSequence(FONT_AWESOME, MassMailingFontAwesomeOptionComponent)],
    };
}

registry
    .category("builder-plugins")
    .add(MassMailingFontAwesomeOptionPlugin.id, MassMailingFontAwesomeOptionPlugin);

import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { withSequence } from "@html_editor/utils/resource";
import { FONT_AWESOME } from "@html_builder/utils/option_sequence";
import { WebsiteFontAwesomeOptionComponent } from "./font_awesome_option";

class WebsiteFontAwesomeOptionPlugin extends Plugin {
    static id = "website.FontAwesomeOption";
    resources = {
        builder_options: [withSequence(FONT_AWESOME, WebsiteFontAwesomeOptionComponent)],
    };
}

registry
    .category("builder-plugins")
    .add(WebsiteFontAwesomeOptionPlugin.id, WebsiteFontAwesomeOptionPlugin);

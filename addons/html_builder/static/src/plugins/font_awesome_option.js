import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "./border_configurator_option";

export class FontAwesomeOptionComponent extends BaseOptionComponent {
    static template = "html_builder.FontAwesomeOptionComponent";
    static selector = "span.fa, i.fa, .social_media_img";
    static components = { BorderConfigurator };
}

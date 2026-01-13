import { useDomState } from "@html_builder/core/utils";
import { FontAwesomeOptionComponent } from "@html_builder/plugins/font_awesome_option";

export class WebsiteFontAwesomeOptionComponent extends FontAwesomeOptionComponent {
    static template = "website.WebsiteFontAwesomeOptionComponent";
    static exclude = "[data-oe-xpath]";
    setup() {
        super.setup();
        this.state = useDomState((editingElement) => {
            const hasRestrictedClass =
                editingElement.closest(".s_social_media") || editingElement.closest(".s_share");
            return {
                showBackground: !hasRestrictedClass,
                showBorder: !hasRestrictedClass,
                showSize: !hasRestrictedClass,
            };
        });
    }
}

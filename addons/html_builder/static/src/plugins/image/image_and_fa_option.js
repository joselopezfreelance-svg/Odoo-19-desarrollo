import { BaseOptionComponent } from "@html_builder/core/utils";
import { socialMediaElementsSelector } from "./replace_media_option";

export class ImageAndFaOption extends BaseOptionComponent {
    static template = "html_builder.ImageAndFaOption";
    static selector = "span.fa, i.fa, img";
    static exclude = `[data-oe-type='image'] > img, [data-oe-xpath], ${socialMediaElementsSelector}`;
    static name = "imageAndFaOption";
}

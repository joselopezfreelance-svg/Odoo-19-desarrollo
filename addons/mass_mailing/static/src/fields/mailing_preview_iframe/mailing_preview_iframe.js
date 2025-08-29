import { registry } from "@web/core/registry";
import { useBus } from "@web/core/utils/hooks";
import { renderToFragment } from "@web/core/utils/render";
import { isBrowserSafari } from "@web/core/browser/feature_detection";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
import { Component, onMounted, useState, useEffect, useRef } from "@odoo/owl";

export class MailingPreviewIframe extends Component {
    static template = "mass_mailing.MailingPreviewIframe";
    static props = {
        ...standardFieldProps,
    };

    setup() {
        this.state = useState({
            isMobileMode: this.env.isSmall,
        });
        this.iframeRef = useRef("iframeRef");
        this.iframeLoaded = Promise.withResolvers();

        onMounted(() => {
            if (this.iframeRef.el.contentDocument.readyState === "complete") {
                this.onIframeLoaded();
            } else {
                this.iframeRef.el.addEventListener("load", () => this.onIframeLoaded(), {
                    once: true,
                });
            }
        });

        useEffect(
            () => {
                this.iframeLoaded.promise.then(() => {
                    this.iframeRef.el?.contentDocument.body.replaceChildren(this.renderBodyContent());
                });
            },
            () => [this.props.record.data.preview_record_ref]
        );

        useBus(this.env.bus, "PREVIEW:CHANGE_MODE", ({ detail }) => {
            this.iframeLoaded.promise.then(() => {
                this.state.isMobileMode = detail.isMobileMode;
                this.updateIframeSize(detail.isMobileMode);
            });
        });
    }

    renderHeadContent() {
        return renderToFragment("mass_mailing.IframeHead", this);
    }

    renderBodyContent() {
        return renderToFragment("mass_mailing.MailingPreviewIframeBody", this);
    }

    onIframeLoaded() {
        this.iframeRef.el?.contentDocument.head.appendChild(this.renderHeadContent());
        this.iframeRef.el?.contentDocument.body.appendChild(this.renderBodyContent());
        this.iframeLoaded.resolve();
    }

    updateIframeSize(isMobileMode) {
        const iframe = this.iframeRef.el;
        if (isMobileMode) {
            // same styling for mobile as we have in 'mass_mailing_iframe'
            iframe.style.width = "367px";
            iframe.style.height = "668px";
            iframe.style.transform = "";
            iframe.contentDocument.body.scrollTop = 0;
        } else {
            // as modal width is not wide enough to display iframe in desktop mode,
            // we explicitly give desktop width to it.
            const desktopWidth = 1400;
            const containerWidth = document.querySelector(".modal-body").getBoundingClientRect().width;
            // need to scale down iframe, so that it fits in modal
            const scale = containerWidth / desktopWidth;
            iframe.style.width = `${desktopWidth}px`;
            iframe.style.transform = `scale(${scale})`;
            iframe.style.transformOrigin = "top left";
            iframe.style.height = "100vh";
        }
    }

    get isBrowserSafari() {
        return isBrowserSafari();
    }
}

export const mailingPreviewIframe = {
    component: MailingPreviewIframe,
    supportedTypes: ["html"],
};

registry.category("fields").add("mailing_preview_iframe", mailingPreviewIframe);

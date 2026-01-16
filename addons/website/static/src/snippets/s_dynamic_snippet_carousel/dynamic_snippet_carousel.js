import { DynamicSnippet } from "@website/snippets/s_dynamic_snippet/dynamic_snippet";
import { registry } from "@web/core/registry";

import { utils as uiUtils } from "@web/core/ui/ui_service";

export class DynamicSnippetCarousel extends DynamicSnippet {
    static selector = ".s_dynamic_snippet_carousel";
    dynamicContent = {
        ...this.dynamicContent,
        _root: {
            ...this.dynamicContent._root,
            "t-on-slide.bs.carousel": (ev) => this.onSlide(ev),
            "t-on-slid.bs.carousel": () => this.togglePrevButton(),
        },
    };

    setup() {
        super.setup();
        this.templateKey = "website.s_dynamic_snippet.carousel";
        this.holder = this.el.querySelector(".s_dynamic_content_holder");
        this.content = this.el.querySelector(".s_dynamic_snippet_content");
        this.carouselEl = this.el.querySelector(".carousel");
        this.index = -1;
    }

    start() {
        super.start();
        this.togglePrevButton();
    }

    /**
     * @returns {number} The index of the slide containing the "active" class.
     */
    getActiveSlideIndex() {
        const slides = this.carouselEl.querySelectorAll(".carousel-item");
        return [...slides].findIndex((s) => s.classList.contains("active"));
    }

    /**
     * @returns {number} The chunk size of the carousel.
     */
    getChunkSize() {
        const chunkSize = getComputedStyle(this.carouselEl).getPropertyValue(
            "--o-carousel-chunk-size"
        );
        return chunkSize ? parseInt(chunkSize) : 1;
    }

    /**
     * @returns {"single" | "all"} Carousel scrolling mode.
     */
    getScrollMode() {
        return this.el.classList.contains("o_carousel_multi_items") ? "single" : "all";
    }

    /**
     * Updates the visibility of the "Previous" navigation button.
     *
     * The button is hidden when backward navigation is not allowed:
     * - In "single" scroll mode: hidden when at the initial position as
     *   earlier slides may not exist yet due to lazy loading.
     * - In "all" scroll mode: hidden when on the first slide.
     *
     * This prevents users from navigating to non-existent previous slides.
     */
    togglePrevButton() {
        const prev = this.el.querySelector(".carousel-control-prev");
        if (!this.carouselEl || !prev) {
            return;
        }
        const index = this.getActiveSlideIndex();
        if (this.getScrollMode() === "single") {
            prev.classList.toggle("d-none", this.hasMore && this.index == -1);
        } else {
            prev.classList.toggle("d-none", this.hasMore && index === 0);
        }
    }

    /**
     * Handles the carousel slide event and triggers lazy loading when needed.
     *
     * Tracks the current navigation position and loads more data when
     * approaching the end of available slides:
     * - In "all" scroll mode: triggers when reaching the last slide.
     * - In "single" scroll mode: triggers 4 items before the end to ensure
     *   smooth scrolling.
     *
     * Prevents the default slide behavior during data fetching, then manually
     * advances the carousel once new data is loaded.
     *
     * @param {Event} ev
     */
    async onSlide(ev) {
        ev.direction === "left" ? this.index++ : this.index--;
        const slides = this.carouselEl.querySelectorAll(".carousel-item");
        const index = this.getActiveSlideIndex();
        if (
            this.hasMore &&
            (index === slides.length - 1 ||
                (this.getScrollMode() === "single" &&
                    this.index === this.fetchedData.length - this.getChunkSize()))
        ) {
            ev.preventDefault();
            this.content?.classList.add("d-none");
            this.holder?.classList.remove("d-none");
            await this.fetchData();
            this.appendContent();
            this.holder?.classList.add("d-none");
            this.content?.classList.remove("d-none");
            const carouselInstance = window.Carousel.getOrCreateInstance(this.carouselEl);
            carouselInstance.next();
        }
    }

    /**
     * @override
     */
    renderContent() {
        super.renderContent();
        this.carouselEl = this.el.querySelector(".carousel");
        // reset index to -1 when re-rendering
        this.index = -1;
        this.togglePrevButton();
    }

    /**
     * @override
     */
    appendContent() {
        if (!this.carouselEl) {
            return;
        }
        this.prepareContent(this.data);
        const templateAreaEl = this.el.querySelector(".dynamic_snippet_template");
        this.services["public.interactions"].stopInteractions(templateAreaEl);
        const oldInnerEl = templateAreaEl.querySelector(".carousel-inner");
        const newInnerEl = this.renderedContentNode.querySelector(".carousel-inner");
        const newSlides = [...newInnerEl.children];
        newSlides[0].classList.remove("active");
        if (this.getScrollMode() === "single") {
            const referenceNode = oldInnerEl.children[this.getChunkSize()];
            newSlides.forEach((el) => oldInnerEl.insertBefore(el, referenceNode));
        } else {
            oldInnerEl.append(...newSlides);
        }
        this.services["public.interactions"].startInteractions(templateAreaEl);
    }

    /**
     * @override
     */
    getQWebRenderOptions() {
        const scrollMode = this.getScrollMode();
        return Object.assign(super.getQWebRenderOptions(...arguments), {
            interval: parseInt(this.el.dataset.carouselInterval),
            rowPerSlide: parseInt(uiUtils.isSmall() ? 1 : this.el.dataset.rowPerSlide || 1),
            scrollMode: scrollMode,
        });
    }
}

registry
    .category("public.interactions")
    .add("website.dynamic_snippet_carousel", DynamicSnippetCarousel);

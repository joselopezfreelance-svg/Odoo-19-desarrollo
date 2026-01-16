import { registry } from "@web/core/registry";
import { Interaction } from "@web/public/interaction";
import { getDataURLFromFile } from "@web/core/utils/urls";
import { checkFileSize } from "@web/core/utils/files";
import { _t } from "@web/core/l10n/translation";
import { browser } from "@web/core/browser/browser";

export class PortalProfileEditor extends Interaction {
    static selector = ".o_portal_profile_card";

    dynamicContent = {
        ".o_file_upload": {
            "t-on-change": this.onFileChange
        },
        ".o_portal_profile_pic_edit": {
            "t-on-click.prevent": this.onEditProfile,
        },
        ".o_portal_profile_pic_clear": {
            "t-on-click.prevent": this.onClearProfile,
        },
    };

    setup() {
        this.notification = this.services.notification;
        this.fileInputEl = this.el.querySelector(".o_file_upload");
        this.profileImgEl = this.el.querySelector(".o_profile_picture_img");
        this.editBtn = this.el.querySelector(".o_portal_profile_pic_edit");
        this.clearBtn = this.el.querySelector(".o_portal_profile_pic_clear");
    }

    async onEditProfile() {
        this.fileInputEl.click();
    }

    async onClearProfile() {
        this.disableButtons();
        this.profileImgData = null;

        await new Promise((resolve, reject) => {
            this.profileImgEl.onload = () => resolve();
            this.profileImgEl.onerror = reject;
            this.profileImgEl.src = "/web/static/img/placeholder.png";
        });

        await this.save();
    }

    async onFileChange() {
        this.disableButtons();
        const file = this.fileInputEl.files[0];
        if (!file) {
            return;
        }
        if (!checkFileSize(file.size, this.notification)) {
            return;
        }
        if (!file.size) {
            console.warn(`Error uploading file: ${file.name}`);
            this.notification.add(
                _t("There was a problem while uploading your file."),
                { type: "danger" }
            );
            return;
        }
        const dataUrl = await getDataURLFromFile(file);
        const base64Data = dataUrl.split(",")[1];
        await new Promise((resolve, reject) => {
            this.profileImgEl.onload = () => resolve();
            this.profileImgEl.onerror = () => {
                reject(new Error("Image load failed"));
            };
            this.profileImgEl.src = `data:${file.type};base64,${base64Data}`;
        });
        // Store data only AFTER image is ready
        this.profileImgData = base64Data;
        await this.save();
    }


    disableButtons() {
        this.editBtn.classList.add("disabled");
        this.clearBtn.classList.add("disabled");
    }

    async save() {
        try {
            await this.services.orm.write(
                "res.users",
                [parseInt(this.profileImgEl.dataset.userId)],
                { image_1920: this.profileImgData }
            );
        } catch {
            this.notification.add(_t("An error occurred while saving your profile."), {
                type: "danger",
            });
        } finally {
            browser.location.reload();
        }
    }
}

registry.category("public.interactions").add("portal.portal_profile_editor", PortalProfileEditor);

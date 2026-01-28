/**
 * Service Management JavaScript
 *
 * @package Media_Khodro
 */
(function($) {
    'use strict';

    class MKServiceManagement {
        constructor() {
            // Flag to prevent double submission
            this.isFormSubmitting = false;
            this.map = null;
            this.marker = null;

            // Bind methods
            this.handleFormSubmit = this.handleFormSubmit.bind(this);
            this.validateForm = this.validateForm.bind(this);
            this.showToast = this.showToast.bind(this);

            this.init();
        }

        init() {
            // Register submit handler once
            $(document)
                .off('submit.mkService', '#mk-service-form')
                .on('submit.mkService', '#mk-service-form', this.handleFormSubmit);
            this.bindEvents();
            this.initMap();
            this.initMediaUploader();
            this.initFeaturedToggle();
        }

        bindEvents() {
            // Featured checkbox toggle
            $('input[name="service_featured"]').on('change', (e) => this.toggleFeaturedText(e));

            // Phone number validation
            $('#provider_phone').on('input', (e) => this.validatePhoneInput(e));

            // Character counter for excerpt
            $('#service_excerpt').on('input', (e) => this.updateCharacterCount(e));
        }

        initMap() {
            if (typeof google !== 'undefined' && $('#service-map').length) {
                // Default location (Tehran, Iran)
                const defaultLat = $('#service_latitude').val() || 35.6892;
                const defaultLng = $('#service_longitude').val() || 51.389;

                const mapOptions = {
                    center: { lat: parseFloat(defaultLat), lng: parseFloat(defaultLng) },
                    zoom: 12,
                    mapTypeId: google.maps.MapTypeId.ROADMAP
                };

                this.map = new google.maps.Map(document.getElementById('service-map'), mapOptions);

                this.marker = new google.maps.Marker({
                    position: { lat: parseFloat(defaultLat), lng: parseFloat(defaultLng) },
                    map: this.map,
                    draggable: true,
                    title: 'موقعیت ارائه خدمت'
                });

                // Update inputs when marker is dragged
                this.marker.addListener('dragend', (event) => {
                    const lat = event.latLng.lat();
                    const lng = event.latLng.lng();
                    $('#service_latitude').val(lat.toFixed(6));
                    $('#service_longitude').val(lng.toFixed(6));
                });

                // Update marker position when inputs change
                $('#service_latitude, #service_longitude').on('input', () => this.updateMarkerFromInputs());

                // Click on map to place marker
                this.map.addListener('click', (event) => {
                    const lat = event.latLng.lat();
                    const lng = event.latLng.lng();

                    this.marker.setPosition({ lat: lat, lng: lng });
                    $('#service_latitude').val(lat.toFixed(6));
                    $('#service_longitude').val(lng.toFixed(6));
                });
            }
        }

        updateMarkerFromInputs() {
            const lat = parseFloat($('#service_latitude').val());
            const lng = parseFloat($('#service_longitude').val());

            if (!isNaN(lat) && !isNaN(lng) && this.marker && this.map) {
                const position = { lat: lat, lng: lng };
                this.marker.setPosition(position);
                this.map.setCenter(position);
            }
        }

        initMediaUploader() {
            const uploadBtn = $('#upload-image');
            if (!uploadBtn.length) return;

            uploadBtn.on('click', (e) => {
                e.preventDefault();

                // Wait for wp.media to be available
                if (typeof wp === 'undefined' || typeof wp.media === 'undefined') {
                    console.error('WordPress media library not loaded');
                    alert('کتابخانه رسانه وردپرس در دسترس نیست. لطفاً صفحه را رفرش کنید.');
                    return;
                }

                const mediaUploader = wp.media({
                    title: 'انتخاب تصویر خدمت',
                    button: {
                        text: 'انتخاب تصویر'
                    },
                    library: {
                        type: 'image'
                    },
                    multiple: false
                });

                mediaUploader.on('select', () => {
                    const attachment = mediaUploader.state().get('selection').first().toJSON();
                    if (attachment && attachment.id) {
                        $('#service_thumbnail').val(attachment.id);
                        $('#image-preview').html(
                            `<img src="${attachment.url}" alt="تصویر خدمت" style="max-width: 100%; height: auto;">`
                        );
                        $('#remove-image').show();
                    }
                });

                mediaUploader.open();
            });

            $('#remove-image').on('click', () => {
                $('#service_thumbnail').val('');
                $('#image-preview').empty();
                $('#remove-image').hide();
            });
        }

        initFeaturedToggle() {
            this.toggleFeaturedText();
        }

        toggleFeaturedText() {
            const isChecked = $('input[name="service_featured"]').is(':checked');
            $('#featured-text-group').toggle(isChecked);
        }

        validatePhoneInput(e) {
            const input = $(e.target);
            let value = input.val().replace(/\D/g, '');

            // Limit to 11 digits
            if (value.length > 11) {
                value = value.substring(0, 11);
            }

            input.val(value);
        }

        updateCharacterCount(e) {
            const textarea = $(e.target);
            const maxLength = textarea.attr('maxlength');
            const currentLength = textarea.val().length;

            // You can add a counter display here if needed
            // For now, just prevent exceeding max length
            if (currentLength > maxLength) {
                textarea.val(textarea.val().substring(0, maxLength));
            }
        }

        async handleFormSubmit(e) {
            e.preventDefault();

            const form = $(e.target);
            const submitBtn = form.find('[type="submit"]').first();

            if (submitBtn.prop('disabled')) {
                console.log('Form is already submitting...');
                return;
            }

            if (this.isFormSubmitting || MKServiceManagement.isSubmitting) {
                console.log('Form is already submitting...');
                return;
            }

            this.isFormSubmitting = true;
            MKServiceManagement.isSubmitting = true;

            console.log('=== فرم در حال ارسال ===');

            const originalText = submitBtn.html();

            try {
                // Check object
                if (!window.mkServiceManagement) {
                    console.error('ERROR: mkServiceManagement not found in window object!');
                    this.showToast('خطا در بارگذاری اسکریپت‌ها. لطفاً صفحه را رفرش کنید.', 'error');
                    return;
                }

                // Get nonce from the form or localized data
                const formNonce = form.find('input[name="nonce"]').val();
                const nonce = formNonce || window.mkServiceManagement.nonce || this.getNonceFromPage();

                if (!nonce || nonce === 'undefined' || nonce === '') {
                    console.error('ERROR: Nonce is missing or empty!');
                    this.showToast('خطای امنیتی. لطفاً صفحه را رفرش کنید و دوباره تلاش کنید.', 'error');
                    return;
                }

                // Validate form
                if (!this.validateForm()) {
                    return;
                }

                // Loading state - disable submit button
                const savingText = window.mkServiceManagement.strings?.saving || 'در حال ذخیره...';
                submitBtn.prop('disabled', true).html('<i class="fas fa-spinner fa-spin"></i> ' + savingText);

                // Collect form data
                const formData = new FormData(form[0]);

                // Debug: display form data
                console.log('=== داده‌های فرم ===');
                for (let pair of formData.entries()) {
                    console.log(pair[0] + ': ' + pair[1]);
                }

                // Use nonce from form/localized data
                console.log('Using nonce:', nonce);

                // Set action and nonce with proper names
                formData.set('action', 'mk_save_service');
                formData.set('nonce', nonce);

                // Set service_id with proper name
                const serviceId = form.find('input[name="service_id"]').val() || '0';
                formData.set('service_id', serviceId);

                // Use AJAX URL
                const ajaxUrl = window.mkServiceManagement.ajaxUrl || '/wp-admin/admin-ajax.php';
                console.log('ارسال به:', ajaxUrl);

                // Send request
                const response = await $.ajax({
                    url: ajaxUrl,
                    type: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false,
                    dataType: 'json',
                    cache: false,
                    timeout: 30000
                });

                console.log('پاسخ موفق:', response);

                if (response && response.success) {
                    this.showToast(response.data.message, 'success');

                    // Redirect after success
                    setTimeout(() => {
                        if (response.data.redirect) {
                            window.location.href = response.data.redirect;
                        } else {
                            window.location.reload();
                        }
                    }, 1500);
                } else {
                    const errorMsg =
                        response && response.data && response.data.message
                            ? response.data.message
                            : 'خطا در ذخیره اطلاعات';
                    throw new Error(errorMsg);
                }
            } catch (error) {
                console.error('خطا در ارسال فرم:', error);

                let errorMessage = 'خطا در ارتباط با سرور';

                if (error.status === 403) {
                    errorMessage =
                        'دسترسی غیرمجاز. ممکن است nonce منقضی شده باشد. لطفاً صفحه را رفرش کنید.';
                } else if (error.status === 404) {
                    errorMessage = 'آدرس درخواست یافت نشد.';
                } else if (error.responseJSON && error.responseJSON.data && error.responseJSON.data.message) {
                    errorMessage = error.responseJSON.data.message;
                }

                this.showToast(errorMessage, 'error');
                submitBtn.html(originalText).prop('disabled', false);
            } finally {
                this.isFormSubmitting = false;
                MKServiceManagement.isSubmitting = false;
            }
        }

        // Helper to find nonce from page in multiple places
        getNonceFromPage() {
            console.log('جستجوی nonce در صفحه...');

            // 1. Meta tag
            const metaNonce = document.querySelector('meta[name="mk_service_nonce"]');
            if (metaNonce && metaNonce.content) {
                console.log('Nonce found in meta tag:', metaNonce.content);
                return metaNonce.content;
            }

            // 2. Hidden input
            const inputNonce = document.querySelector('input[name="mk_service_nonce"]');
            if (inputNonce && inputNonce.value) {
                console.log('Nonce found in input:', inputNonce.value);
                return inputNonce.value;
            }

            // 3. Inline script
            const scripts = document.querySelectorAll('script:not([src])');
            for (let script of scripts) {
                const content = script.textContent;
                if (content.includes('mk_service_nonce')) {
                    const match = content.match(/"nonce"\s*:\s*"([^"]+)"/);
                    if (match && match[1]) {
                        console.log('Nonce found in inline script:', match[1]);
                        return match[1];
                    }
                }
            }

            // 4. URL param (debug)
            const urlParams = new URLSearchParams(window.location.search);
            const paramNonce = urlParams.get('mk_nonce');
            if (paramNonce) {
                console.log('Nonce found in URL parameter:', paramNonce);
                return paramNonce;
            }

            console.log('No nonce found in page');
            return null;
        }

        validateForm() {
            const requiredFields = ['service_title', 'service_content'];
            let isValid = true;

            requiredFields.forEach((field) => {
                const element = $(`#${field}`);
                if (!element.val().trim()) {
                    element.addClass('error');
                    isValid = false;
                } else {
                    element.removeClass('error');
                }
            });

            if (!isValid) {
                this.showToast(mkServiceManagement.strings.required_fields, 'error');
            }

            return isValid;
        }

        async deleteService(serviceId) {
            if (!confirm(mkServiceManagement.strings.delete_confirm)) {
                return;
            }

            try {
                const response = await this.ajaxRequest({
                    action: 'mk_delete_service',
                    service_id: serviceId,
                    nonce: mkServiceManagement.nonce
                });

                if (response.success) {
                    this.showToast(response.data.message, 'success');
                    // Reload page to update list
                    setTimeout(() => {
                        window.location.reload();
                    }, 1000);
                } else {
                    throw new Error(response.data.message);
                }
            } catch (error) {
                this.showToast(error.message, 'error');
            }
        }

        async ajaxRequest(data) {
            return new Promise((resolve, reject) => {
                if (typeof mkServiceManagement === 'undefined' || !mkServiceManagement.ajaxUrl) {
                    reject(new Error('خطا در بارگذاری اسکریپت‌ها'));
                    return;
                }

                $.ajax({
                    url: mkServiceManagement.ajaxUrl,
                    type: 'POST',
                    data: data,
                    processData: data instanceof FormData ? false : true,
                    contentType: data instanceof FormData ? false : 'application/x-www-form-urlencoded',
                    dataType: 'json',
                    success: (response) => {
                        if (response && (response.success || response.data)) {
                            resolve(response);
                        } else {
                            // Try to parse as JSON if it's a string
                            try {
                                const parsed = typeof response === 'string' ? JSON.parse(response) : response;
                                resolve(parsed);
                            } catch (e) {
                                reject(new Error('پاسخ نامعتبر از سرور'));
                            }
                        }
                    },
                    error: (xhr) => {
                        let errorMessage = 'خطا در ارتباط با سرور';

                        if (xhr.responseText) {
                            try {
                                const errorData = JSON.parse(xhr.responseText);
                                if (errorData.data && errorData.data.message) {
                                    errorMessage = errorData.data.message;
                                } else if (errorData.message) {
                                    errorMessage = errorData.message;
                                }
                            } catch (e) {
                                // If not JSON, check if it's HTML error page
                                if (xhr.status === 403) {
                                    errorMessage = 'دسترسی غیرمجاز. لطفاً دوباره وارد شوید.';
                                } else if (xhr.status === 404) {
                                    errorMessage = 'صفحه مورد نظر یافت نشد.';
                                } else if (xhr.status === 500) {
                                    errorMessage = 'خطای سرور. لطفاً دوباره تلاش کنید.';
                                }
                            }
                        }

                        reject(new Error(errorMessage));
                    }
                });
            });
        }

        showToast(message, type = 'info') {
            // Remove existing toasts
            $('.auth-toast').remove();

            // Create new toast
            const toast = $(`
                <div class="auth-toast auth-toast-${type}">
                    <div class="toast-content">
                        <i class="fas ${this.getToastIcon(type)}"></i>
                        <span>${message}</span>
                    </div>
                </div>
            `);

            // Add to page
            $('body').append(toast);

            // Auto remove after 5 seconds
            setTimeout(() => {
                toast.fadeOut(300, function() {
                    $(this).remove();
                });
            }, 5000);
        }

        getToastIcon(type) {
            const icons = {
                success: 'fa-check-circle',
                error: 'fa-exclamation-circle',
                warning: 'fa-exclamation-triangle',
                info: 'fa-info-circle'
            };

            return icons[type] || icons.info;
        }
    }

    window.mkServiceManagement = window.mkServiceManagement || {};

    window.mkServiceManagement.deleteService = function(serviceId) {
        if (window.mkServiceManager) {
            window.mkServiceManager.deleteService(serviceId);
        }
    };

    // Initialize when document is ready
    // $(document).ready(() => {
    //     if ($('.mk-service-form-wrapper').length || $('.mk-service-list-wrapper').length) {
    //         window.mkServiceManager = new MKServiceManagement();
    //     }
    // });
})(jQuery);

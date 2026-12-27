import Player from '@jsc/bilibiliplayer/js/player';
import STATE from '@jsc/bilibiliplayer/js/player/state';
import { Button } from '../ui/button';
class ColorPicker {
    private container: any;
    private config: any;
    private triggerBtn: any;
    private MAJOR_COLOR_ARR = ['00', '33', '66', '99', 'CC', 'FF'];
    private LEVEL_WARNING = '等级Lv2 解锁此功能';
    private activeColor = 'FFFFFF';
    private disabled = false;
    private prefix: string;
    private componentName = 'color-picker';
    private openStatus = 0;
    private $container!: JQuery;
    private $inputGroup!: JQuery;
    private $panel!: JQuery;
    private $mask!: JQuery;
    private $color!: JQuery;
    private $input!: JQuery;
    private $loginBtn!: JQuery;
    private $levelWarning!: JQuery;
    private $callbackBtn!: JQuery;
    private inited = false;
    /** 当前选择的会员彩色弹幕类型（0 为普通颜色） */
    private colorful = 0;
    private $colorfulRow: JQuery | null = null;
    private colorfulPanel: { type: number; icon?: string; icon_web?: string }[] = [];
    private colorfulLoaded = false;
    /** 当前用户是否为有效大会员（决定是否展示会员彩色入口） */
    private userVip = false;
    /** 会员彩色在取色器中的渐变展示（取官方渐变图中段取样，左右两端各留少量过渡） */
    private static readonly COLORFUL_GRADIENT =
        'linear-gradient(90deg, #df56a3 0%, #c45ea9 17%, #aa66b0 33%, #9070b8 50%, #7875bc 67%, #5f7dc2 83%, #4286c9 100%)';

    private panelShowTimer!: number;
    private panelHideTimer!: number;
    private panelShowTimerDelay!: number;

    constructor(public player: Player, container: any, config: any) {
        this.config = $.extend(
            {
                triggerBtn: '',
                changedMode: 1, // 0 : color, 1 : background
                callback: function () { },
                onChange: function (color: string) { },
                onOpen: function () { },
                onClose: function () { },
                /** 是否在调色板中展示「大会员专属弹幕颜色」 */
                enableColorful: false,
            },
            config,
        );
        this.container = container;
        this.triggerBtn = this.config.triggerBtn || this.container;
        this.prefix = player.prefix;
        this.config.triggerBtn.on('click', this.enopen.bind(this));
        this.player.userLoadedCallback((status: any) => {
            this.userVip = !!status && Number(status.vip_type) > 0 && Number(status.vip_status) === 1;
            if (this.userVip) this.loadColorful();
            this.syncColorfulVisibility();
        });
        // this.globalEvents();
    }
    private globalEvents() {
        this.config.triggerBtn &&
            this.config.triggerBtn.hover(
                () => {
                    this.clearPanelTimer(true);
                    this.player.trigger(STATE.EVENT.VIDEO_PANEL_HOVER);
                    this.panelShowTimer = window.setTimeout(
                        () => {
                            this.open();
                        },
                        this.player.config.touchMode ? 0 : 300,
                    );
                },
                () => {
                    this.panelHideTimer = window.setTimeout(
                        () => {
                            this.clearPanelTimer();
                        },
                        this.player.config.touchMode ? 0 : 200,
                    );
                },
            );
        this.player.bind(STATE.EVENT.VIDEO_PANEL_HOVER, () => {
            this.clearPanelTimer();
        });
    }
    private clearPanelTimer(hover?: boolean) {
        this.panelShowTimer && clearTimeout(this.panelShowTimer);
        if (this.panelHideTimer) {
            clearTimeout(this.panelHideTimer);
            this.panelHideTimer = <any>null;
            if (!hover) {
                // 为了解决重复上报问题
                this.panelShowTimerDelay && clearTimeout(this.panelShowTimerDelay);
                this.close();
            }
        }
    }
    private _cssPrefix(className: string) {
        return `${this.prefix}-${this.componentName}-${className}`;
    }
    private _getColorSpan(color: string) {
        return `<span class="color-span" name="color_picker" data-color="${color}" style="background-color:#${color}"></span>`;
    }
    private _getColorPanel() {
        let panelHtml = '';
        const parentHtml = '<div class="color-spans clearfix">';
        const parentLineHtml = '<div class="color-spans color-line clearfix">';
        const colorArr = this.MAJOR_COLOR_ARR;
        const len = colorArr.length;
        const spFirst = 0;
        const spLast = len - 1;
        let i: number;
        let j: number;
        let k: number;
        // first line
        panelHtml += parentLineHtml;
        for (i = 0; i < len; i++) {
            panelHtml += this._getColorSpan(colorArr[i] + colorArr[i] + colorArr[i]);
        }

        panelHtml += this._getColorSpan(colorArr[spLast] + colorArr[spFirst] + colorArr[spFirst]);
        panelHtml += this._getColorSpan(colorArr[spFirst] + colorArr[spLast] + colorArr[spFirst]);
        panelHtml += this._getColorSpan(colorArr[spFirst] + colorArr[spFirst] + colorArr[spLast]);
        panelHtml += this._getColorSpan(colorArr[spLast] + colorArr[spLast] + colorArr[spFirst]);
        panelHtml += this._getColorSpan(colorArr[spFirst] + colorArr[spLast] + colorArr[spLast]);
        panelHtml += this._getColorSpan(colorArr[spLast] + colorArr[spFirst] + colorArr[spLast]);
        panelHtml += '</div>';

        // second line
        panelHtml += parentLineHtml;
        for (i = 0; i < len * 2; i++) {
            panelHtml += this._getColorSpan('000000');
        }
        panelHtml += '</div>';

        // six loop part

        for (i = 0; i < len; i++) {
            panelHtml += parentHtml;

            for (j = 0; j < len; j++) {
                for (k = 0; k < len; k++) {
                    panelHtml += this._getColorSpan(colorArr[i] + colorArr[k] + colorArr[j]);
                }
            }

            panelHtml += '</div>';
        }

        return panelHtml;
    }

    private _initialize() {
        if (!this.inited) {
            this.inited = true;

            const cssPrefix = this._cssPrefix.bind(this);

            this.$container = $('<div>').addClass(cssPrefix('container disabled')).appendTo(this.container);

            this.$inputGroup = $('<div>').addClass(cssPrefix('input-group ')).appendTo(this.$container);
            this.$panel = $('<div>').addClass(cssPrefix('panel clearfix')).appendTo(this.$container);
            this.$mask = $('<div>').addClass(cssPrefix('mask')).appendTo(this.$container);

            // this.$title = $('<span>').addClass(cssPrefix('color-title')).html('色值').appendTo(this.$inputGroup);
            this.$color = $('<span>')
                .addClass(cssPrefix('color-current'))
                .css('background-color', `#${this.activeColor}`)
                .appendTo(this.$inputGroup);
            this.$input = $('<input>')
                .attr('type', 'text')
                .attr('name', 'color_picker')
                .attr('maxlength', 6)
                .addClass(cssPrefix('color-code'))
                .val(this.activeColor)
                .appendTo(this.$inputGroup);

            this.$panel.html(this._getColorPanel());
            this.initColorful();

            this.$loginBtn = $('<a href="javascript:void(0);" >')
                .addClass(cssPrefix('mask-warning login-btn hover-show'))
                .appendTo(this.$mask);
            this.$levelWarning = $('<span>')
                .addClass(cssPrefix('mask-warning warning-text hover-show'))
                .html(this.LEVEL_WARNING)
                .appendTo(this.$mask);

            this.$callbackBtn = $('<span>').addClass(cssPrefix('current-color')).appendTo(this.config.triggerBtn);
            this.config.triggerBtn.addClass('relative').find('i').addClass('relative').css('zIndex', 10);

            this.$panel.find(`.color-span[data-color="${this.activeColor}"]`).attr('data-active', 1);

            new Button(this.$loginBtn, {
                label: "请先登录"
            }).on("click", e => {
                this.player.quicklogin?.load();
            });

            this._bindEvents();

            this.enable(0);

            typeof this.config.callback === 'function' && this.config.callback(this.enable.bind(this));
        }
    }
    private _bindEvents() {
        const that = this;

        this.$panel
            .on('click', '.color-span', function () {
                if ($(this).hasClass('color-span-colorful')) return;
                that.disabled = true;
                that.changeColor('', $(this), true);
            });

        this.$input.on('keyup', function (e) {
            const $this = $(this);
            let code = String($this.val())['trim']();
            const which = e.which;

            code = code
                .replace(/[^0-9a-fA-F]/g, '')
                .substr(0, 6)
                .toUpperCase();

            if (which === 13) {
                code = ('000000' + code).substr(-6);
                that.changeColor(code, null, true);
            } else if (which < 37 || which > 40) {
                $this.val(code);
                code.length && that.changeColor(code);
            }
        });

        this.player.$window.on('click contextmenu', function (e: any) {
            if (
                that.openStatus &&
                !$.contains(that.$container[0], e.target) &&
                !$.contains(that.config.triggerBtn[0], e.target) &&
                that.config.triggerBtn[0] !== e.target
            ) {
                that.close();
            }
        });
    }
    changeColor(color: string, $color?: JQuery | null, autoClose?: boolean) {
        if (!this.inited) {
            this._initialize();
        }

        let $current = this.$panel.find(`.color-span[data-color="${color}"]`);

        if ($color && $color.length) {
            color = $color.attr('data-color')!;
            $current = $color;
        }

        this.$panel.find('.color-span.active').removeClass('active');
        $current.eq(0).addClass('active');

        color && this.$input.val(color);
        color && this.$color.css({ 'background-color': `#${color}`, 'background-image': 'none' });

        if (autoClose) {
            this.$panel.find('.color-span[data-active="1"]').attr('data-active', 0);
            $current.attr('data-active', 1);
            // 选择了普通颜色：取消会员彩色选中状态
            this.colorful = 0;
            this.$panel.find('.color-span-colorful').removeClass('active').attr('data-active', 0);
            this.$callbackBtn.css('background-image', '');

            this.activeColor = color;

            switch (this.config.changedMode) {
                case 0:
                    this.$callbackBtn.css('color', `#${color}`);
                    break;
                case 1:
                    this.$callbackBtn.css('background-color', `#${color}`);
                    break;
                default:
                    break;
            }

            typeof this.config.onChange === 'function' &&
                this.config.onChange({ color: parseInt(color, 16), value: color, colorful: 0 });
            this.close();
        }
    }

    /** 在调色板中创建「大会员专属弹幕颜色」入口（仅弹幕发送颜色选择启用） */
    private initColorful() {
        if (!this.config.enableColorful) return;
        const that = this;
        this.$colorfulRow = $('<div>')
            .addClass(this._cssPrefix('colorful-row') + ' color-spans clearfix')
            .hide()
            .appendTo(this.$panel);
        this.$colorfulRow.on('click', '.color-span-colorful', function (e: any) {
            e.preventDefault();
            e.stopPropagation();
            that.selectColorful(Number($(this).attr('data-colorful')));
        });
        if (this.colorfulPanel.length) {
            this.renderColorful();
        } else if (this.userVip) {
            this.loadColorful();
        }
    }
    /** 会员彩色开关（高级设置里的「弹幕会员彩色」）关闭时不显示该色块 */
    private isColorfulVisible() {
        if (!this.config.enableColorful || !this.userVip || !this.colorfulPanel.length) return false;
        const enabled = this.player.get ? this.player.get('setting_config', 'vipColorful') : true;
        return enabled !== false;
    }
    private syncColorfulVisibility() {
        if (!this.$colorfulRow) return;
        this.$colorfulRow.toggle(this.isColorfulVisible());
    }
    /** 向新版接口获取可用的会员彩色样式列表 */
    private loadColorful() {
        if (this.colorfulLoaded || !this.config.enableColorful) return;
        const oid = this.player.config && this.player.config.cid;
        if (!oid) return;
        this.colorfulLoaded = true;
        const pid = (this.player.config && this.player.config.aid) || 0;
        const url = `//api.bilibili.com/x/v2/dm/panel?oid=${oid}&pid=${pid}&type=1`;
        fetch(url, { credentials: 'include' })
            .then((res) => res.json())
            .then((json) => {
                const panel = json && json.code === 0 && json.data && json.data.colorful_panel;
                this.colorfulPanel = Array.isArray(panel) ? panel : [];
                this.renderColorful();
            })
            .catch(() => {
                this.colorfulLoaded = false;
            });
    }
    private renderColorful() {
        if (!this.$colorfulRow) return;
        const list = this.$colorfulRow;
        list.empty();
        if (!this.colorfulPanel.length) {
            this.$colorfulRow.hide();
            return;
        }
        this.colorfulPanel.forEach((item) => {
            const $span = $('<span>')
                .addClass('color-span color-span-colorful')
                .attr('data-colorful', item.type)
                .attr('title', '大会员专属弹幕颜色')
                .css({ 'background-image': ColorPicker.COLORFUL_GRADIENT, 'background-size': '100% 100%' });
            list.append($span);
        });
        this.syncColorfulVisibility();
    }
    /** 选择会员彩色弹幕样式：colorful 传类型值，颜色按新版播放器固定为白色 */
    private selectColorful(type: number) {
        if (!type) return;
        this.colorful = type;
        this.$panel.find('.color-span.active').removeClass('active');
        this.$panel.find('.color-span[data-active="1"]').attr('data-active', 0);
        const $target = this.$panel.find(`.color-span-colorful[data-colorful="${type}"]`);
        $target.addClass('active').attr('data-active', 1);
        this.activeColor = 'FFFFFF';
        this.$input.val('FFFFFF');
        this.$color.css({
            'background-color': 'transparent',
            'background-image': ColorPicker.COLORFUL_GRADIENT,
            'background-size': '100% 100%',
            'background-position': 'center',
        });
        this.$callbackBtn.css({
            color: '#FFFFFF',
            'background-color': 'transparent',
            'background-image': ColorPicker.COLORFUL_GRADIENT,
            'background-size': '100% 100%',
            'background-position': 'center',
        });
        typeof this.config.onChange === 'function' &&
            this.config.onChange({ color: parseInt('FFFFFF', 16), value: 'FFFFFF', colorful: type });
    }

    enopen() {
        if (!this.inited) {
            this._initialize();
        }

        if (!this.$container.hasClass('active')) {
            this.open();
        }
        // else {
        //     this.close();
        // }
    }

    open() {
        if (!this.inited) {
            this._initialize();
        }

        this.syncColorfulVisibility();

        const $lastActive = this.$panel.find('.color-span[data-active="1"]');
        this.$panel.find('.color-span.active').removeClass('active');
        if ($lastActive.length) {
            if ($lastActive.hasClass('color-span-colorful')) {
                this.colorful = Number($lastActive.attr('data-colorful')) || this.colorful;
                $lastActive.addClass('active');
            } else {
                this.colorful = 0;
                const lastColor = $lastActive.attr('data-color') || '';
                if (lastColor) {
                    this.$input.val(lastColor);
                    this.$color.css({ 'background-color': `#${lastColor}`, 'background-image': 'none' });
                }
                $lastActive.addClass('active');
            }
        }

        this.openStatus = 1;
        setTimeout(() => {
            // 防止刚执行初始化导致的动画失效
            this.$container.addClass('active');
        }, 0);

        typeof this.config.onOpen === 'function' && this.config.onOpen();
    }

    close() {
        if (!this.inited) {
            this._initialize();
        }

        this.openStatus = 0;
        this.$container.removeClass('active');
        this.disabled = false;

        typeof this.config.onClose === 'function' && this.config.onClose();
    }

    enable(status: number) {
        if (!this.inited) {
            this._initialize();
        }

        // 0 : un login
        // 1 : level 1

        switch (status) {
            case 0:
                this.$loginBtn.show();
                this.$levelWarning.hide();
                break;
            case 1:
                this.$loginBtn.hide();
                this.$levelWarning.show();
                break;
            default:
                this.$container.removeClass('disabled');
                break;
        }

        if (!this.colorful) {
            this.changeColor('FFFFFF');
        }
    }

    disable() {
        if (!this.inited) {
            this._initialize();
        }

        this.$container.addClass('disabled');
    }
}

export default ColorPicker;
import './polyfills';

import { Log } from '@shared/utils';
import loadProgress from './component/progress';
import GrayManager from './component/graymanager';
import EmbedPlayer from './component/embedplayer';

Log.d('Ping');

window.loadProgress = loadProgress;
window.GrayManager = GrayManager;
window.EmbedPlayer = EmbedPlayer;

//////////////////////////// 活动页宽屏：把在线人数 + 弹幕列表/屏蔽设定放入页面自带的 danmukuBox ////////////////////////////
const FESTIVAL_BOX_CLASS = 'bilibili-player-danmuku-box';
const FESTIVAL_BOX_COLLAPSED = 'bilibili-player-danmuku-box-collapsed';
const FESTIVAL_BOX_TOP = 'bilibili-player-danmuku-box-top';
const FESTIVAL_BOX_HEADER = 'bilibili-player-danmuku-box-header';
const FESTIVAL_BOX_BODY = 'bilibili-player-danmuku-box-body';
const FESTIVAL_BOX_MENU = 'bilibili-player-danmuku-box-menu';

const FESTIVAL_BOX_DOTS_SVG =
    '<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">' +
    '<circle cx="7" cy="2.5" r="1.3"/><circle cx="7" cy="7" r="1.3"/><circle cx="7" cy="12.5" r="1.3"/></svg>';
const FESTIVAL_BOX_ARROW_SVG =
    '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' +
    '<path d="M2.5 4.75L8 10.25L13.5 4.75" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** 活动页（如 festival 页）在播放器外提供了 #danmukuBox，用来放弹幕列表和人数 */
function getFestivalDanmakuBox(): HTMLElement | null {
    const box = document.getElementById('danmukuBox');
    if (!box) return null;
    // 只处理播放器外的活动页占位，避免影响旧版视频页
    if (box.closest('#bilibili-player') || box.closest('#bilibiliPlayer')) return null;
    return box;
}

/** 活动页的主题文本色写在各块块标题的行内样式上（如 #71f0ff），取来用于人数/标题 */
function getFestivalBoxTextColor(box: HTMLElement): string {
    const parent = box.parentElement;
    const title =
        parent &&
        parent.querySelector('.video-section-title, .recommend-list_title, .video-toobar_title, .video-toolbar-title');
    if (title) {
        const color = getComputedStyle(title).color;
        if (color) return color;
    }
    return '';
}

function syncFestivalDanmakuBoxHeight() {
    const box = getFestivalDanmakuBox();
    if (!box || !box.classList.contains(FESTIVAL_BOX_CLASS)) return;
    const top = box.querySelector('.' + FESTIVAL_BOX_TOP) as HTMLElement | null;
    const header = box.querySelector('.' + FESTIVAL_BOX_HEADER) as HTMLElement | null;
    const body = box.querySelector('.' + FESTIVAL_BOX_BODY) as HTMLElement | null;
    const playerEl = document.querySelector('#bilibili-player') as HTMLElement | null;
    if (!body) return;
    const totalHeight = playerEl && playerEl.offsetHeight ? playerEl.offsetHeight : 556;
    const topHeight = top ? top.offsetHeight : 0;
    const headerHeight = header ? header.offsetHeight : 0;
    body.style.height = Math.max(160, totalHeight - topHeight - headerHeight) + 'px';
    // 去掉 body 的内边距后，白底列表要一直铺到 body 底部：直接按剩余空间设置列表滚动区高度
    try {
        const listPanel = body.querySelector('.bilibili-player-danmaku') as HTMLElement | null;
        if (listPanel && body.offsetHeight > 0 && listPanel.offsetHeight > 0) {
            const fn = listPanel.querySelector('.bilibili-player-danmaku-function') as HTMLElement | null;
            const footer = listPanel.querySelector('.bilibili-player-danmaku-btn-footer') as HTMLElement | null;
            const management = listPanel.querySelector('.bilibili-player-danmaku-management') as HTMLElement | null;
            const wrap = listPanel.querySelector('.bilibili-player-danmaku-wrap') as HTMLElement | null;
            if (wrap) {
                const wrapHeight = Math.max(
                    80,
                    body.clientHeight - (fn ? fn.offsetHeight : 0) - (footer ? footer.offsetHeight : 0) - (management ? management.offsetHeight : 0),
                );
                wrap.style.height = wrapHeight + 'px';
                wrap.style.maxHeight = 'none';
                const $ = (window as any).jQuery;
                if ($ && typeof $.fn.mCustomScrollbar === 'function') {
                    try {
                        $(wrap).mCustomScrollbar('update');
                    } catch (e) { }
                }
            }
        }
    } catch (e) { }
}

function closeFestivalBoxMenu() {
    const box = getFestivalDanmakuBox();
    if (!box) return;
    const menu = box.querySelector('.' + FESTIVAL_BOX_MENU) as HTMLElement | null;
    if (menu) menu.classList.remove('show');
    box.classList.remove('bilibili-player-danmuku-box-menu-open');
}

/** 切换活动页盒子里的面板：弹幕列表 / 屏蔽设定 / 高级弹幕（均复用旧版播放器自己的面板） */
function selectFestivalBoxPanel(kind: string) {
    const box = getFestivalDanmakuBox();
    const aux = document.getElementById('playerAuxiliary') as HTMLElement | null;
    if (!box || !aux) return;
    const title = box.querySelector('.bilibili-player-danmuku-box-title');
    const advPanel = aux.querySelector(':scope > .bilibili-player-adv-danmaku') as HTMLElement | null;
    if (kind === 'adv') {
        const advMenu = aux.querySelector(
            '.bilibili-player-setting-menu-wrap .bilibili-player-setting-menu-list[value="advDanmaku"]',
        ) as HTMLElement | null;
        if (!advMenu || advMenu.classList.contains('disabled') || !advPanel) return;
        advMenu.click();
        // 高级弹幕面板在辅助栏里与 wraplist 平级，需要把 filter-wrap 面板隐藏掉防止叠在一起
        aux.querySelectorAll('.bilibili-player-wraplist > .bilibili-player-filter-wrap').forEach((node) => {
            (node as HTMLElement).style.display = 'none';
        });
        advPanel.style.display = 'block';
        // 标题栏隐藏后内容如果仍超出，则改为可滚动而不是被父级 overflow:hidden 裁掉
        window.setTimeout(() => {
            try {
                advPanel.style.overflowY =
                    advPanel.scrollHeight > advPanel.clientHeight + 1 ? 'auto' : 'visible';
            } catch (e) { }
        }, 0);
        title && (title.textContent = '高级弹幕');
        return;
    }
    advPanel && (advPanel.style.display = 'none');
    const tab = aux.querySelector(
        kind === 'block' ? '.bilibili-player-filter-btn-block' : '.bilibili-player-filter-btn-list',
    ) as HTMLElement | null;
    try {
        // 旧版 handler 遇到 active 会直接 return；先摘掉 active，让切换真正执行并触发面板 resize
        aux.querySelectorAll('.bilibili-player-filter-btn.active').forEach((btn) => btn.classList.remove('active'));
        tab && tab.click();
        // 旧版按钮处于 active 状态时 click 会被忽略，这里直接切换面板显示保证结果正确
        const role = kind === 'block' ? 'block' : 'list';
        aux.querySelectorAll('.bilibili-player-wraplist > .bilibili-player-filter-wrap').forEach((node) => {
            (node as HTMLElement).style.display = node.getAttribute('role') === role ? 'block' : 'none';
        });
    } catch (e) { }
    title && (title.textContent = kind === 'block' ? '屏蔽设定' : '弹幕列表');
}

/** 将旧版播放器的在线人数、弹幕列表/屏蔽设定面板挂载到活动页的 danmukuBox 中 */
function attachFestivalDanmakuBox() {
    const bofqi = (document.querySelector('#bilibili-player') || document.querySelector('#bofqi')) as HTMLElement | null;
    if (!bofqi || !bofqi.classList.contains('wide')) return;
    const box = getFestivalDanmakuBox();
    if (!box) return;
    const aux = document.getElementById('playerAuxiliary') as HTMLElement | null;
    if (!aux) return;

    const wrap = (box.querySelector('.danmaku-wrap') as HTMLElement | null) || box;
    let top = wrap.querySelector(':scope > .' + FESTIVAL_BOX_TOP) as HTMLElement | null;
    let header = wrap.querySelector(':scope > .' + FESTIVAL_BOX_HEADER) as HTMLElement | null;
    let body = wrap.querySelector(':scope > .' + FESTIVAL_BOX_BODY) as HTMLElement | null;
    const firstAttach = !body;

    // 上面部分：在线人数（沿用旧版 .bilibili-player-watching-number 节点，在线人数更新自动同步）
    if (!top) {
        top = document.createElement('div');
        top.className = FESTIVAL_BOX_TOP;
        top.innerHTML = '<span class="bilibili-player-danmuku-box-info"></span>';
        wrap.insertBefore(top, wrap.firstChild);
    }
    // 整块移入旧版「在线人数 + 弹幕数」结构，数字更新由播放器原有的引用自动同步
    const topInfo = top.querySelector('.bilibili-player-danmuku-box-info') as HTMLElement | null;
    const watching = aux.querySelector('.bilibili-player-watching') as HTMLElement | null;
    const danmakuNumber = aux.querySelector('.bilibili-player-danmaku-number') as HTMLElement | null;
    if (topInfo && watching && watching.parentElement !== topInfo) {
        topInfo.appendChild(watching);
    }
    if (topInfo && danmakuNumber && danmakuNumber.parentElement !== topInfo) {
        topInfo.appendChild(danmakuNumber);
    }

    // 下面部分：和新版页面一样的标题行「弹幕列表 ⋮ …… ⌄」+ 展开后的白底列表面板
    if (!header) {
        header = document.createElement('div');
        header.className = FESTIVAL_BOX_HEADER;
        header.setAttribute('aria-expanded', 'false');
        header.innerHTML =
            '<span class="bilibili-player-danmuku-box-title">弹幕列表</span>' +
            '<span class="bilibili-player-danmuku-box-more" role="button" tabindex="0" title="更多">' +
            FESTIVAL_BOX_DOTS_SVG +
            '</span>' +
            '<span class="' + FESTIVAL_BOX_MENU + '">' +
            '<span class="bilibili-player-danmuku-box-menu-item" data-kind="list">弹幕列表</span>' +
            '<span class="bilibili-player-danmuku-box-menu-item" data-kind="block">屏蔽设定</span>' +
            '<span class="bilibili-player-danmuku-box-menu-item" data-kind="adv">高级弹幕</span>' +
            '</span>' +
            '<span class="bilibili-player-danmuku-box-arrow">' +
            FESTIVAL_BOX_ARROW_SVG +
            '</span>';
        header.addEventListener('click', (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            const more = target.closest('.bilibili-player-danmuku-box-more');
            if (more) {
                e.stopPropagation();
                const menu = header!.querySelector('.' + FESTIVAL_BOX_MENU) as HTMLElement | null;
                menu && menu.classList.toggle('show');
                box.classList.toggle(
                    'bilibili-player-danmuku-box-menu-open',
                    !!menu && menu.classList.contains('show'),
                );
                return;
            }
            const item = target.closest('.bilibili-player-danmuku-box-menu-item') as HTMLElement | null;
            if (item) {
                e.stopPropagation();
                const kind = item.getAttribute('data-kind') || 'list';
                closeFestivalBoxMenu();
                // 收起状态下从菜单选择面板时，自动展开盒子
                if (box.classList.contains(FESTIVAL_BOX_COLLAPSED)) {
                    box.classList.remove(FESTIVAL_BOX_COLLAPSED);
                    header!.setAttribute('aria-expanded', 'true');
                    syncFestivalDanmakuBoxHeight();
                }
                selectFestivalBoxPanel(kind);
                syncFestivalDanmakuBoxHeight();
                return;
            }
            toggleFestivalDanmakuBox();
        });
        wrap.insertBefore(header, body);
    }

    if (!body) {
        body = document.createElement('div');
        body.className = FESTIVAL_BOX_BODY + ' bilibili-player';
        wrap.appendChild(body);
    }
    if (aux.parentElement !== body) {
        // 整个右侧栏移入盒子，旧版播放器的辅助面板逻辑与样式上下文都保持完整
        body.innerHTML = '';
        body.appendChild(aux);
    }

    // 活动页块块自带的背景色保留在 box 上，文本色取节庆主题色
    const themeColor = getFestivalBoxTextColor(box);
    themeColor && box.style.setProperty('--blod-festival-box-color', themeColor);
    box.classList.add(FESTIVAL_BOX_CLASS);
    box.style.display = '';

    if (firstAttach) {
        box.classList.add(FESTIVAL_BOX_COLLAPSED);
        header.setAttribute('aria-expanded', 'false');
        // 默认展示旧版的「弹幕列表」页
        selectFestivalBoxPanel('list');
    }
    syncFestivalDanmakuBoxHeight();
}

/** 播放器模板可能晚于窗口事件才挂载，轮询等待辅助栏出现 */
function scheduleFestivalDanmakuBox(attempt = 0) {
    const bofqi = (document.querySelector('#bilibili-player') || document.querySelector('#bofqi')) as HTMLElement | null;
    if (!bofqi || !bofqi.classList.contains('wide')) return;
    const box = getFestivalDanmakuBox();
    if (!box) return;
    if (!document.getElementById('playerAuxiliary')) {
        if (attempt < 80) {
            window.setTimeout(() => scheduleFestivalDanmakuBox(attempt + 1), 150);
        }
        return;
    }
    attachFestivalDanmakuBox();
}

function toggleFestivalDanmakuBox() {
    const box = getFestivalDanmakuBox();
    if (!box || !box.classList.contains(FESTIVAL_BOX_CLASS)) return;
    closeFestivalBoxMenu();
    const collapsed = box.classList.toggle(FESTIVAL_BOX_COLLAPSED);
    const header = box.querySelector('.' + FESTIVAL_BOX_HEADER) as HTMLElement | null;
    header && header.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    if (!collapsed) {
        syncFestivalDanmakuBoxHeight();
        // 展开时始终回到弹幕列表，并让旧版列表面板按可见尺寸重新计算滚动区高度
        selectFestivalBoxPanel('list');
        syncFestivalDanmakuBoxHeight();
    }
}

/** 点击页面其他位置时收起三点菜单 */
window.addEventListener('click', (e: MouseEvent) => {
    const box = getFestivalDanmakuBox();
    if (!box) return;
    const menu = box.querySelector('.' + FESTIVAL_BOX_MENU) as HTMLElement | null;
    if (!menu || !menu.classList.contains('show')) return;
    const target = e.target as HTMLElement;
    if (target.closest('.' + FESTIVAL_BOX_MENU) || target.closest('.bilibili-player-danmuku-box-more')) return;
    closeFestivalBoxMenu();
});

/** 退出宽屏时恢复：人数节点、列表面板放回辅助栏，移走注入的盒子内容并隐藏空占位 */
function detachFestivalDanmakuBox() {
    const box = getFestivalDanmakuBox();
    if (!box || !box.classList.contains(FESTIVAL_BOX_CLASS)) return;
    const aux = document.getElementById('playerAuxiliary') as HTMLElement | null;
    const infoEl = aux && (aux.querySelector('.bilibili-player-info') as HTMLElement | null);
    const watching = box.querySelector('.' + FESTIVAL_BOX_TOP + ' .bilibili-player-watching') as HTMLElement | null;
    const danmakuNumber = box.querySelector('.' + FESTIVAL_BOX_TOP + ' .bilibili-player-danmaku-number') as HTMLElement | null;
    if (aux && infoEl) {
        if (watching && watching.parentElement !== infoEl) infoEl.insertBefore(watching, infoEl.firstChild);
        if (danmakuNumber && danmakuNumber.parentElement !== infoEl) {
            infoEl.insertBefore(danmakuNumber, watching ? watching.nextSibling : infoEl.firstChild);
        }
    }
    const advPanel = box.querySelector('.' + FESTIVAL_BOX_BODY + ' .bilibili-player-adv-danmaku') as HTMLElement | null;
    advPanel && (advPanel.style.display = 'none');
    const playerEl = document.getElementById('bilibiliPlayer') as HTMLElement | null;
    if (aux && playerEl && aux.parentElement !== playerEl) {
        playerEl.appendChild(aux);
    }
    box.querySelectorAll('.' + FESTIVAL_BOX_TOP + ', .' + FESTIVAL_BOX_HEADER + ', .' + FESTIVAL_BOX_BODY).forEach((node) => node.remove());
    box.classList.remove(FESTIVAL_BOX_CLASS, FESTIVAL_BOX_COLLAPSED, 'bilibili-player-danmuku-box-menu-open');
    box.style.removeProperty('--blod-festival-box-color');
    box.style.display = 'none';
}

window.addEventListener('resize', () => {
    const box = getFestivalDanmakuBox();
    if (box && box.classList.contains(FESTIVAL_BOX_CLASS)) {
        syncFestivalDanmakuBoxHeight();
    }
});

window.player_fullwin = (status: boolean) => {
    const bofqi = document.querySelector('#bilibili-player') || document.querySelector('#bofqi');
    if (window.PlayerAgent && typeof window.PlayerAgent.player_fullwin === 'function') {
        window.PlayerAgent.player_fullwin(status);
    }
    if (status === false) {
        if (bofqi !== null) {
            bofqi.classList.remove('wide');
            document.body.classList.remove('player-mode-widescreen');
        }
        detachFestivalDanmakuBox();
    }
    if (status === false && window.ff_embed_stack === null) {
        return;
    }
    if (window.ff_embed_stack === null) {
        window.ff_embed_stack = [];
        window.ff_embed_stack_style = [];
        let pObj = bofqi;
        do {
            if (pObj !== null) {
                pObj.setAttribute('embed_stack', 'true');
                window.ff_embed_stack.push(pObj);
                pObj = pObj.parentNode as Element; //临时改成as Element，后面建议改成pObj.parentElement
            }
        } while (pObj);
    }
    if (status) {
        // for compatible old version
        if (bofqi !== null) {
            bofqi.classList.add('webfullscreen');
            document.body.classList.add('player-mode-webfullscreen');
            document.body.classList.add('player-fullscreen-fix');
        }
    } else {
        if (bofqi !== null) {
            bofqi.classList.remove('webfullscreen');
            document.body.classList.remove('player-mode-webfullscreen');
            document.body.classList.remove('player-fullscreen-fix');
        }
    }
};

window.player_widewin = () => {
    const bofqi = document.querySelector('#bilibili-player') || document.querySelector('#bofqi');
    if (bofqi !== null) {
        bofqi.classList.remove('webfullscreen');
        bofqi.classList.add('wide');
        document.body.classList.remove('player-mode-webfullscreen');
        document.body.classList.remove('player-fullscreen-fix');
        document.body.classList.add('player-mode-widescreen');
        scheduleFestivalDanmakuBox();
        if (window.PlayerAgent && typeof window.PlayerAgent.player_widewin === 'function') {
            window.PlayerAgent.player_widewin();
        }
    }
};

window.heimu = (api: number, b: number) => {
    let heimu: HTMLElement | null = document.querySelector('#heimu');
    if (!heimu) {
        const head = document.querySelector('head');
        if (head) {
            head.insertAdjacentHTML(
                'beforeend',
                '<style id="black-mask">#heimu {background: #000; position: fixed; top: 0; left: 0; display: none; height: 100%; width: 100%; opacity: 0.9; z-index: 10015;} .player-mode-blackmask #bofqi {z-index: 10016; position: relative !important} .player-mode-blackmask #bilibili-player {z-index: 10016; position: relative !important}</style>',
            );
        }
        document.body.insertAdjacentHTML('beforeend', '<div id="heimu"></div>');
        heimu = document.querySelector('#heimu');
    }
    if (b === 0) {
        if (heimu !== null) {
            heimu.style.display = 'none';
            document.body.classList.remove('player-mode-blackmask');
        }
    } else {
        if (heimu !== null) {
            document.body.classList.add('player-mode-blackmask');
            heimu.style.opacity = `.${api / 10}`;
            heimu.style.filter = `alpha(opacity=${api})`;
            heimu.style.display = 'block';
        }
    }
};

window.getAuthorInfo = () => {
    let upInfo,
        uname,
        face,
        attention = false;
    const mid = parseInt(<any>window.mid, 10);
    if (window.AttentionList && window.AttentionList.indexOf(mid) >= 0) {
        attention = true;
    }
    upInfo = document.querySelector('.upinfo');
    if (upInfo) {
        const name = upInfo.querySelector('.name');
        if (name !== null) {
            // @ts-ignore
            uname = name.textContent(); //此处代码猜测有问题，建议后面修改为name.textContent
        }
        const faceImg = upInfo.querySelector('.u-face img');
        if (faceImg !== null) {
            face = faceImg.getAttribute('src');
        }
    } else {
        upInfo = document.querySelector('.zu_play_info');
        if (upInfo) {
            const userA = upInfo.querySelector('.upload_user a');
            if (userA !== null) {
                uname = userA.getAttribute('card');
            }
            const userImg = upInfo.querySelector('.upload_user img');
            if (userImg !== null) {
                face = userImg.getAttribute('src');
            }
        }
    }
    return {
        mid,
        uname,
        face,
        attention,
    };
};

window.flashChecker = () => {
    let hasFlash = false, // 是否安装了flash
        flashVersion = 0; // flash版本
    const isIE =
        (!!/msie [\w.]+/.exec(navigator.userAgent.toLowerCase()) && !/Edge/i.test(navigator.userAgent)) ||
        /Trident/i.test(navigator.userAgent); // 是否IE浏览器
    if (isIE) {
        try {
            const swf = new window.ActiveXObject!('ShockwaveFlash.ShockwaveFlash');
            if (swf) {
                hasFlash = true;
                const vSwf = swf.GetVariable('$version');
                flashVersion = parseInt(vSwf.split(' ')[1].split(',')[0], 10);
            }
        } catch (e) {
            console.error(e);
        }
    } else if (navigator.plugins && navigator.plugins.length > 0) {
        const swf: any = navigator.plugins[<keyof PluginArray>'Shockwave Flash'];
        if (swf) {
            hasFlash = true;
            const words = swf.description.split(' ');
            for (let i = 0; i < words.length; ++i) {
                if (!isNaN(parseInt(words[i], 10))) {
                    flashVersion = parseInt(words[i], 10);
                }
            }
        }
    }
    return {
        hasFlash,
        flashVersion,
    };
};

window.deltaFilter = (event: WheelEvent) => {
    let delta = 0;
    if (event['wheelDelta'] || event.deltaY) {
        delta = (event['wheelDelta'] || -event.deltaY * 40) / 40;
        if (window.opera) {
            delta = -delta;
        }
    } else if (event.detail) {
        delta = -event.detail;
    }
    return delta;
};

//////////////////////////// 全局增强 ////////////////////////////
declare global {
    interface Window {
        loadProgress: typeof loadProgress;
        GrayManager: typeof GrayManager;
        EmbedPlayer: typeof EmbedPlayer;
        player_fullwin: (status: boolean) => void;
        player_widewin: () => void;
        heimu: (api: number, b: number) => void;
        getAuthorInfo: () => {
            mid: number;
            uname: any;
            face: string | null | undefined;
            attention: number | boolean;
        };
        flashChecker: () => {
            hasFlash: boolean;
            flashVersion: number;
        };
        deltaFilter: (event: WheelEvent) => number;
        opera?: Record<PropertyKey, any>;
        mid?: number;
        AttentionList?: number[];
        ff_embed_stack?: Element[];
        ff_embed_stack_style?: Element[];
        userStatus?: {
            status?: {
                (...v: any[]): any;
                isLogin: boolean;
            }
        };
        UserStatus?: {
            status?: {
                (...v: any[]): any;
                isLogin: boolean;
            };
            userInfo: {
                [key: string]: any;
            }
        };
        BILIMessage?: Function;
        webAbTest?: Record<PropertyKey, any>;
        __FLV_P2P_TYPE__?: number;
        __DASH_P2P_TYPE__?: number;
        pausePanel?: Function;
        showRealNameBind?: Function;
        bangumiCallNext?: Function;
        season_id?: number;
        episode_id?: number;
        callAppointPart?: Function;
        stopPremiere?: Function;
        MiniLogin?: new () => {
            showComponent: Function;
            addEventListener: Function;
        };
        loadLoginStatus?: Function;
        bangumiPlayerLogin?: Function;
        showError?: Function;
        showCoopModal?: Function;
        showVipPay?: Function;
        $pbp?: {
            destroy: Function;
            init: Function;
            hide: Function;
            show: Function;
            stateStore?: {
                pbpstatus?: number;
                pbptagstr?: string;
            };
        };
        BiliPBP?: new (param: any) => Window["$pbp"];
        userSetVol?: boolean;
        show1080p?: Function;
        ActiveXObject?: new (ProgID: string) => any;
    }
    interface WheelEvent {
        wheelDelta?: number;
    }
}
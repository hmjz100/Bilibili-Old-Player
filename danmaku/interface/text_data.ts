/**
 * @file TODO: 完善声明
 */
export default interface ITextDataInterface extends ITextData {
    zIndex?: number;
    divClassName?: string;
    duration?: number;
    canvas?: {
        canvas: CanvasImageSource;
        width: number;
        height: number;
    }[];
    vDanmaku?: boolean;
    showed?: boolean;
    attr?: number;
    flag?: number;
    headImg?: string;
    picture?: string;
    /** 彩蛋弹幕：前缀图片（如电影彩蛋「徐福烩饭」），显示在文字前 */
    prefixImg?: string;
    /** 彩蛋弹幕：后缀图片，显示在文字后 */
    suffixImg?: string;
    /** 会员彩色弹幕类型（如 60001 大会员渐变彩色） */
    colorful?: number;
    /** 会员彩色弹幕的渐变资源 JSON：{ fill_color, stroke_color } */
    colorfulImg?: string;
    /** 新版特殊弹幕（彩蛋/特效）animation.id */
    effectId?: number;
    /** 新版特殊弹幕 animation JSON 原始解析结果 */
    effectInfo?: any;
    on?: boolean;
    likes?: {
        num: number
    };
    border?: boolean;
    borderColor?: number;
    offsetTop?: number;
    pool?: number;
    uhash?: string;
    weight?: number;
}
export interface ITextData {
    dmid: string;
    mode: number;
    size: number;
    date: number;
    class: number;
    stime: number;
    color: number;
    uid: string;
    text: string;
    mid?: number;
    uname?: string;
}
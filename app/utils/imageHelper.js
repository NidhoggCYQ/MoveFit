// 跨平台食物图片选择、等比压缩（<=800px）并编码为 JPEG Base64 工具
// 兼容 HarmonyOS NEXT / Android APK / iPhone Safari PWA / H5

// #ifdef APP-HARMONY
import { readFileAsBase64 as hmReadFileBase64 } from '@/uni_modules/movefit-reminder'
// #endif

function compressBlobInBrowser(fileOrUrl, maxDim = 800, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
            try {
                let w = img.naturalWidth || img.width || 800
                let h = img.naturalHeight || img.height || 600
                const scale = Math.min(1, maxDim / Math.max(w, h))
                w = Math.max(1, Math.round(w * scale))
                h = Math.max(1, Math.round(h * scale))
                const canvas = document.createElement('canvas')
                canvas.width = w
                canvas.height = h
                const ctx = canvas.getContext('2d')
                ctx.fillStyle = '#FFFFFF'
                ctx.fillRect(0, 0, w, h)
                ctx.drawImage(img, 0, 0, w, h)
                const dataUrl = canvas.toDataURL('image/jpeg', quality)
                resolve({
                    previewUrl: dataUrl,
                    base64: dataUrl.replace(/^data:image\/jpeg;base64,/, ''),
                    mimeType: 'image/jpeg',
                })
            } catch (err) {
                reject(err)
            }
        }
        img.onerror = () => reject(new Error('图片解码失败，请换一张清晰照片'))
        if (typeof fileOrUrl === 'string') {
            img.src = fileOrUrl
        } else {
            const reader = new FileReader()
            reader.onload = () => { img.src = String(reader.result || '') }
            reader.onerror = () => reject(new Error('读取相册图片失败'))
            reader.readAsDataURL(fileOrUrl)
        }
    })
}

export function pickAndCompressFoodPhoto() {
    return new Promise((resolve, reject) => {
        uni.chooseImage({
            count: 1,
            sizeType: ['compressed'],
            sourceType: ['camera', 'album'],
            success: async (res) => {
                try {
                    const tempPath = res.tempFilePaths?.[0]
                    const tempFile = res.tempFiles?.[0]
                    if (!tempPath && !tempFile) {
                        reject(new Error('未选择图片'))
                        return
                    }

                    // #ifdef H5
                    const src = (tempFile && typeof File !== 'undefined' && tempFile instanceof File) ? tempFile : tempPath
                    const out = await compressBlobInBrowser(src, 800, 0.78)
                    resolve(out)
                    return
                    // #endif

                    // #ifdef APP-HARMONY
                    let finalPath = tempPath
                    try {
                        const comp = await new Promise((r, j) => {
                            uni.compressImage({
                                src: tempPath,
                                quality: 72,
                                compressedWidth: 800,
                                success: (cr) => r(cr?.tempFilePath || tempPath),
                                fail: () => r(tempPath),
                            })
                        })
                        finalPath = comp || tempPath
                    } catch (_e) {}

                    hmReadFileBase64({
                        filePath: finalPath,
                        success: (r) => {
                            const b64 = String(r?.base64 || '')
                            if (!b64) {
                                reject(new Error('读取图片数据为空'))
                                return
                            }
                            resolve({
                                previewUrl: finalPath,
                                base64: b64,
                                mimeType: 'image/jpeg',
                            })
                        },
                        fail: (err) => reject(new Error(String(err?.message || err || '读取图片失败'))),
                    })
                    return
                    // #endif

                    // #ifdef APP-PLUS
                    const fs = uni.getFileSystemManager && uni.getFileSystemManager()
                    if (fs && typeof fs.readFile === 'function') {
                        fs.readFile({
                            filePath: tempPath,
                            encoding: 'base64',
                            success: (rf) => resolve({ previewUrl: tempPath, base64: rf.data, mimeType: 'image/jpeg' }),
                            fail: () => reject(new Error('读取图片文件失败')),
                        })
                    } else {
                        reject(new Error('当前平台暂不支持直接读取图片'))
                    }
                    // #endif
                } catch (err) {
                    reject(err)
                }
            },
            fail: (err) => {
                const msg = String(err?.errMsg || '')
                if (msg.includes('cancel')) {
                    reject(new Error('CANCELLED'))
                } else {
                    reject(new Error('打开相机或相册失败，请检查相册权限'))
                }
            },
        })
    })
}

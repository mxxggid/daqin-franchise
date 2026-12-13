# 大秦果果加盟系统

加盟入口在 /，工作台在 /admin/，课件与试题编辑在 /admin/editor。学员凭手机号登记，未启用短信验证。登录有效期 7 天，退出后重新学习。工作台下方的数据管理可以通过两分钟内有效的一次性确认码清空全部意向与学习数据，包含真实申请，无法撤销。清空不会撤回已发送的企微消息。

## 本地运行

使用 Node.js 24 执行 node server.cjs，打开 http://127.0.0.1:18763/ 。首次设置密码时在终端查看初始化码。ws 依赖及许可证随库附带。将公司原件和预览图单独放到 private 目录，文件名为 0.pdf、1.pdf、2.pdf、0-2.jpg、1-3.jpg、2-5.jpg、2-9.jpg。

## 服务器

部署目录为 /opt/daqin-franchise，包含 node 可执行文件、应用、ws、ui 和 private。deploy 下的 systemd 和 Nginx 配置使用 jiameng.mxxid.site。先配置 DNS 和 ACME 证书。将随机 16 位小写十六进制初始化码以 DQ_INITIAL_CODE 变量放到 /etc/daqin-franchise.env，文件权限 0600。首次设置密码后可清空此文件。仅开放反向代理，应用监听回环地址。

SQLite 数据保存在 /var/lib/daqin-franchise。升级前停服务并备份整个数据目录，妥善保护申请资料和课件。版本库不包含本机数据和原始课件。企微机器人配置仅在内存中，重启后需重新绑定、核实接收人并开启通知。通知含完整申请信息，仅授权招商人员接收。


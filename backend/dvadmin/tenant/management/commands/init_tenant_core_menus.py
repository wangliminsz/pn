# -*- coding: utf-8 -*-
from django.core.management.base import BaseCommand

from dvadmin.system.models import Menu, Role, RoleMenuPermission


CORE_MENUS = [
    dict(
        web_path='/calendar',
        name='提醒日历',
        name_en='Reminder Calendar',
        name_zh_tw='提醒日曆',
        icon='ele-Calendar',
        sort=4,
        component='system/calendar/index',
        component_name='calendar',
        manager_only=False,
    ),
    dict(
        web_path='/org',
        name='组织架构',
        name_en='Organization',
        name_zh_tw='組織架構',
        icon='ele-Coordinate',
        sort=6,
        component='system/org/index',
        component_name='org',
        manager_only=True,
    ),
    dict(
        web_path='/personal',
        name='个人中心',
        name_en='Profile',
        name_zh_tw='個人中心',
        icon='ele-User',
        sort=10,
        component='system/personal/index',
        component_name='personal',
        manager_only=False,
    ),
]

ROLE_KEYS = ['tenant_manager', 'tenant_supervisor', 'tenant_emp']


class Command(BaseCommand):
    help = '创建租户布局需要的 /calendar /org /personal 菜单并授权给租户角色(幂等)'

    def handle(self, *args, **options):
        for spec in CORE_MENUS:
            menu, created = Menu.objects.get_or_create(
                web_path=spec['web_path'],
                defaults=dict(
                    name=spec['name'],
                    name_en=spec['name_en'],
                    name_zh_tw=spec['name_zh_tw'],
                    icon=spec['icon'],
                    sort=spec['sort'],
                    is_link=False,
                    is_catalog=False,
                    component=spec['component'],
                    component_name=spec['component_name'],
                    status=True,
                    visible=False,
                    is_iframe=False,
                    is_affix=False,
                ),
            )
            if not created:
                # 修正已存在菜单的组件路径, 避免历史数据指向错误组件
                changed = []
                for field in ('component', 'component_name'):
                    if getattr(menu, field) != spec[field]:
                        setattr(menu, field, spec[field])
                        changed.append(field)
                if changed:
                    menu.save(update_fields=changed)
                self.stdout.write(f"菜单 {spec['web_path']} 已存在 (id={menu.id})")
            else:
                self.stdout.write(self.style.SUCCESS(f"已创建菜单 {spec['web_path']} (id={menu.id})"))

            role_keys = ['tenant_manager'] if spec['manager_only'] else ROLE_KEYS
            granted = 0
            for role in Role.objects.filter(key__in=role_keys, tenant_id__isnull=False):
                _, created_perm = RoleMenuPermission.objects.get_or_create(role=role, menu=menu)
                if created_perm:
                    granted += 1
            self.stdout.write(f"  -> 授权新增 {granted} 条")

        self.stdout.write(self.style.SUCCESS('租户核心菜单初始化完成'))

# Create this file: accounts/templatetags/dict_extras.py

from django import template

register = template.Library()

@register.filter
def dict_get(dictionary, key):
    """Get an item from a dictionary"""
    return dictionary.get(key, [])
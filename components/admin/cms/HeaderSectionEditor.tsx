"use client";

import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import ImageUploader from './ImageUploader';
import DynamicList from './DynamicList';

interface HeaderProps {
  value?: {
    logo?: string;
    link1Title?: string;
    link1Url?: string;
    link2Title?: string;
    link2Url?: string;
    marqueeText?: string;
    marqueeItems?: string[];
  };
  onChange: (value: any) => void;
}

export default function HeaderSectionEditor({ value = {}, onChange }: HeaderProps) {
  const updateField = (field: string, val: string) => {
    onChange({ ...value, [field]: val });
  };

  return (
    <Card className="p-6 border-border space-y-6">
      <div>
        <Label className="text-sm font-semibold text-foreground mb-4 block">Header Settings</Label>
        
        <div className="space-y-4">
          <div>
            <Label className="text-xs font-semibold text-[#646464] mb-1 block">Header Logo</Label>
            <ImageUploader
              folder="cms/header" 
              value={value.logo || ''} 
              onChange={(image) => updateField('logo', image)} 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-border pt-4">
            <div>
              <Label className="text-xs font-semibold text-[#646464] mb-1 block">Link 1 Title</Label>
              <Input
                value={value.link1Title || ''}
                onChange={(e) => updateField('link1Title', e.target.value)}
                placeholder="e.g. Special Dish"
                className="h-8 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-[#646464] mb-1 block">Link 1 URL</Label>
              <Input
                value={value.link1Url || ''}
                onChange={(e) => updateField('link1Url', e.target.value)}
                placeholder="e.g. /special-dish"
                className="h-8 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-border pt-4">
            <div>
              <Label className="text-xs font-semibold text-[#646464] mb-1 block">Link 2 Title</Label>
              <Input
                value={value.link2Title || ''}
                onChange={(e) => updateField('link2Title', e.target.value)}
                placeholder="e.g. Book now"
                className="h-8 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-[#646464] mb-1 block">Link 2 URL</Label>
              <Input
                value={value.link2Url || ''}
                onChange={(e) => updateField('link2Url', e.target.value)}
                placeholder="e.g. /book"
                className="h-8 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <Label className="text-sm font-semibold text-foreground mb-4 block">Marquee Settings</Label>
            
            <div className="space-y-4">
              <div>
                {/* <Label className="text-xs font-semibold text-[#646464] mb-1 block">Marquee Text (Single)</Label>
                <Input
                  value={value.marqueeText || ''}
                  onChange={(e) => updateField('marqueeText', e.target.value)}
                  placeholder="e.g. SUBSCRIBE & SAVE 15%"
                  className="h-8 text-sm"
                /> */}
                <p className="text-[10px] text-[#646464] mt-1">This text will be repeated across the marquee. To use multiple varying phrases, add them below.</p>
              </div>

              <div>
                <DynamicList
                  title="Marquee Items (Multiple)"
                  items={value.marqueeItems || []}
                  onChange={(items) => updateField('marqueeItems', items.map((i: any) => typeof i === 'string' ? i : ''))}
                  renderItem={(item: string | any, index: number) => (
                    <Input
                      value={typeof item === 'string' ? item : ''}
                      onChange={(e) => {
                        const newItems = [...(value.marqueeItems || [])];
                        newItems[index] = e.target.value;
                        updateField('marqueeItems', newItems);
                      }}
                      placeholder="e.g. SUBSCRIBE & SAVE"
                      className="h-8 text-sm"
                    />
                  )}
                  emptyMessage="No multiple items added."
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
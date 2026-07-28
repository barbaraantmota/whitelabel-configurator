import React from 'react';
import { Tab } from './Tab';

interface TabItem {
	tabName: string;
	selected?: boolean;
}

interface TabsGroupProps {
	tabs: TabItem[];
	onTabClick?: (tabName: string) => void;
}

const TabsGroup: React.FC<TabsGroupProps> = ({ tabs, onTabClick }) => (
	<div className="cfg-tabs-group" role="tablist">
		{tabs.map((tab) => (
			<Tab key={tab.tabName} tabName={tab.tabName} selected={tab.selected} onClick={() => onTabClick?.(tab.tabName)} />
		))}
	</div>
);

export default TabsGroup;
